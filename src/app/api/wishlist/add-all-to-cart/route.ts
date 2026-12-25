import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getUserFromRequest } from '@/lib/utils'

export async function POST(request: NextRequest) {
  try {
    // Wishlists are per-user: authentication is required and the caller's
    // identity comes from the token, never from the request body.
    const authUser = await getUserFromRequest(request)
    if (!authUser) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      )
    }
    const userId = authUser.userId

    // Get all wishlist items for the authenticated user
    const where = { userId }

    const wishlistItems = await db.wishlist.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            stock: true,
            status: true,
            price: true,
            discountPrice: true,
            unit: true,
          },
        },
      },
    })

    if (wishlistItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Wishlist is empty' },
        { status: 400 }
      )
    }

    let addedCount = 0
    let skippedCount = 0
    const addedItems: string[] = []
    const skippedItems: { productId: string; name: string; reason: string }[] = []

    for (const wishItem of wishlistItems) {
      const product = wishItem.product

      // Skip out of stock or inactive products
      if (!product || product.price <= 0 || (product.discountPrice ?? product.price) <= 0 || product.stock <= 0 || product.status !== 'active') {
        skippedCount++
        skippedItems.push({
          productId: wishItem.productId,
          name: product?.name || 'Unknown Product',
          reason: !product ? 'Product not found' : product.price <= 0 ? 'Price on request' : product.stock <= 0 ? 'Out of stock' : 'Product unavailable',
        })
        continue
      }

      // Check if already in cart (user's own cart)
      const cartWhere = { productId: product.id, userId }

      const existingCart = await db.cartItem.findFirst({ where: cartWhere })

      if (existingCart) {
        // Increment quantity
        await db.cartItem.update({
          where: { id: existingCart.id },
          data: { quantity: existingCart.quantity + 1 },
        })
      } else {
        // Create new cart item
        await db.cartItem.create({
          data: {
            userId,
            productId: product.id,
            quantity: 1,
            unit: product.unit || 'unit',
          },
        })
      }

      addedCount++
      addedItems.push(product.id)
    }

    // Remove added items from the caller's wishlist only
    if (addedItems.length > 0) {
      await db.wishlist.deleteMany({
        where: {
          userId,
          productId: { in: addedItems },
        },
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        addedCount,
        skippedCount,
        addedItems,
        skippedItems,
      },
    })
  } catch (error) {
    console.error('Add all to cart error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
