import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getUserFromRequest, isAdmin } from '@/lib/utils'

type CartItemRecord = Awaited<ReturnType<typeof loadCartItem>>

async function loadCartItem(id: string) {
  return db.cartItem.findUnique({ where: { id } })
}

// Ownership: user carts require a matching authenticated user (or admin);
// guest carts require the owning sessionId (query or body).
async function authorizeCartItem(
  request: NextRequest,
  item: CartItemRecord,
  bodySessionId?: string | null
): Promise<{ status: number; error: string } | null> {
  if (!item) {
    return { status: 404, error: 'Cart item not found' }
  }

  if (item.userId) {
    const authUser = await getUserFromRequest(request)
    if (!authUser) {
      return { status: 401, error: 'Authentication required' }
    }
    if (authUser.userId !== item.userId && !isAdmin(authUser.role)) {
      return { status: 403, error: 'Forbidden' }
    }
    return null
  }

  if (item.sessionId) {
    const urlSessionId = new URL(request.url).searchParams.get('sessionId')
    const provided = urlSessionId || bodySessionId || null
    if (provided && provided === item.sessionId) {
      return null
    }
    return { status: 403, error: 'Forbidden' }
  }

  return { status: 403, error: 'Forbidden' }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const { quantity, unit, sessionId } = body

    if (quantity !== undefined) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
        return NextResponse.json(
          { success: false, error: 'Quantity must be an integer between 1 and 999' },
          { status: 400 }
        )
      }
    }
    if (unit !== undefined && (typeof unit !== 'string' || unit.length < 1 || unit.length > 32)) {
      return NextResponse.json(
        { success: false, error: 'Invalid unit' },
        { status: 400 }
      )
    }

    const existing = await loadCartItem(id)
    const denied = await authorizeCartItem(request, existing, sessionId)
    if (denied) {
      return NextResponse.json({ success: false, error: denied.error }, { status: denied.status })
    }

    const data: Record<string, unknown> = {}
    if (quantity !== undefined) data.quantity = quantity
    if (unit !== undefined) data.unit = unit

    const cartItem = await db.cartItem.update({
      where: { id },
      data,
      include: { product: { select: { id: true, name: true, price: true, discountPrice: true } } },
    })

    return NextResponse.json({ success: true, data: cartItem })
  } catch (error) {
    console.error('Update cart item error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const existing = await loadCartItem(id)
    const denied = await authorizeCartItem(request, existing)
    if (denied) {
      return NextResponse.json({ success: false, error: denied.error }, { status: denied.status })
    }

    await db.cartItem.delete({ where: { id } })

    return NextResponse.json({ success: true, data: null })
  } catch (error) {
    console.error('Delete cart item error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
