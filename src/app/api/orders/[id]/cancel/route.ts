import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getUserIdFromRequest, getUserRoleFromRequest, isAdmin } from '@/lib/utils'
import { invalidateCacheByPrefix } from '@/lib/cache'

// Order tracking timeline steps
const TRACKING_STEPS = [
  { key: 'pending', label: 'Order Placed', description: 'Your order has been placed successfully', step: 1 },
  { key: 'processing', label: 'Processing', description: 'Your order is being prepared', step: 2 },
  { key: 'shipped', label: 'Shipped', description: 'Your order has been shipped', step: 3 },
  { key: 'out_for_delivery', label: 'Out for Delivery', description: 'Your order is out for delivery', step: 4 },
  { key: 'delivered', label: 'Delivered', description: 'Your order has been delivered', step: 5 },
] as const

type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'returned'

function getOrderStep(status: string): number {
  const statusMap: Record<string, number> = {
    pending: 1,
    confirmed: 1,
    processing: 2,
    packed: 2,
    ready_to_ship: 3,
    shipped: 3,
    out_for_delivery: 4,
    delivered: 5,
    cancelled: 0,
    returned: 0,
  }
  return statusMap[status] ?? 0
}

function buildTimeline(orderStatus: OrderStatus, createdAt: Date) {
  const currentStep = getOrderStep(orderStatus)

  if (orderStatus === 'cancelled') {
    return [
      { ...TRACKING_STEPS[0], completed: true, date: createdAt.toISOString(), active: true },
      { key: 'cancelled', label: 'Cancelled', description: 'This order has been cancelled', step: 2, completed: true, date: null, active: false },
    ]
  }

  if (orderStatus === 'returned') {
    return [
      ...TRACKING_STEPS.map((step, idx) => ({
        ...step,
        completed: idx < currentStep,
        date: idx === 0 ? createdAt.toISOString() : null,
        active: idx === currentStep - 1,
      })),
      { key: 'returned', label: 'Returned', description: 'This order has been returned', step: 6, completed: true, date: null, active: false },
    ]
  }

  return TRACKING_STEPS.map((step, idx) => ({
    ...step,
    completed: idx < currentStep,
    date: idx === 0 ? createdAt.toISOString() : null,
    active: idx === currentStep - 1,
  }))
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const userId = await getUserIdFromRequest(request)
    const role = await getUserRoleFromRequest(request)
    const body = await request.json()
    const { reason } = body

    const order = await db.order.findUnique({
      where: { id },
      include: { items: true },
    })

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      )
    }

    // Cancellation requires authentication (null caller must never match a
    // guest order's null userId).
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      )
    }

    // Non-admin users can only cancel their own orders
    if (!isAdmin(role) && order.userId !== userId) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      )
    }

    // Friendly pre-check; the authoritative gate is the conditional flip
    // inside the transaction below (protects against concurrent cancels).
    const nonCancellableStatuses = ['shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned']
    if (nonCancellableStatuses.includes(order.orderStatus)) {
      return NextResponse.json(
        { success: false, error: `Order cannot be cancelled when status is '${order.orderStatus}'. Only pending, confirmed, or processing orders can be cancelled.` },
        { status: 400 }
      )
    }

    // All-or-nothing cancellation: conditional status flip + stock restore +
    // coupon release + status-history entry must succeed together, so a crash
    // can never leave a cancelled order with unrestored stock, and two
    // concurrent cancels can never double-restock.
    class OrderCancelRaceError extends Error {}

    try {
      await db.$transaction(async (tx) => {
        const flipped = await tx.order.updateMany({
          where: { id, orderStatus: { notIn: nonCancellableStatuses } },
          data: {
            orderStatus: 'cancelled',
            orderNote: reason
              ? `${order.orderNote || ''}\nCancellation reason: ${reason}`.trim()
              : order.orderNote,
          },
        })
        if (flipped.count === 0) {
          throw new OrderCancelRaceError()
        }

        // Restore stock for cancelled order items
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          })
        }
        if (order.couponCode) {
          await tx.coupon.updateMany({
            where: { code: order.couponCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          })
        }

        // Refund loyalty points redeemed at checkout (1 point = 1 taka),
        // mirroring the deduction recorded at order creation.
        if (order.loyaltyDiscountAmount > 0 && order.userId) {
          const points = Math.round(order.loyaltyDiscountAmount)
          const updatedUser = await tx.user.update({
            where: { id: order.userId },
            data: { loyaltyBalance: { increment: points } },
            select: { loyaltyBalance: true },
          })
          await tx.loyaltyPoint.create({
            data: {
              userId: order.userId,
              points,
              balance: updatedUser.loyaltyBalance,
              type: 'refund',
              description: `Points refunded for cancelled order ${order.orderNumber}`,
              orderId: order.id,
            },
          })
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            status: 'cancelled',
            note: reason ? `Cancelled: ${reason}` : 'Cancelled by customer',
            changedBy: userId,
          },
        })
      })
    } catch (e) {
      if (e instanceof OrderCancelRaceError) {
        return NextResponse.json(
          { success: false, error: 'Order has already been cancelled or advanced and can no longer be cancelled.' },
          { status: 400 }
        )
      }
      throw e
    }

    // Stock and coupon counts changed — bust cached product reads so the
    // restored stock is visible immediately (product:<id> keys hold stock).
    await invalidateCacheByPrefix(['product'], ['products'])

    const updatedOrder = await db.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                images: {
                  where: { isFeatured: true },
                  take: 1,
                  select: { url: true, alt: true },
                },
              },
            },
          },
        },
        payment: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    })

    if (!updatedOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      )
    }

    // Build tracking timeline for cancelled order
    const timeline = buildTimeline(updatedOrder.orderStatus as OrderStatus, updatedOrder.createdAt)

    const trackingDetails = {
      currentStatus: updatedOrder.orderStatus,
      currentStep: getOrderStep(updatedOrder.orderStatus),
      totalSteps: 5,
      timeline,
      trackingNumber: updatedOrder.orderNumber,
      carrier: 'Orbit Healthcare Delivery',
    }

    // Enhance items with product images
    const enhancedItems = updatedOrder.items.map((item) => ({
      ...item,
      product: item.product ? {
        ...item.product,
        image: item.product.images[0]?.url || null,
        imageAlt: item.product.images[0]?.alt || item.product.name,
      } : null,
    }))

    return NextResponse.json({
      success: true,
      data: {
        ...updatedOrder,
        items: enhancedItems,
        tracking: trackingDetails,
        cancellationReason: reason || null,
      },
    })
  } catch (error) {
    console.error('Cancel order error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
