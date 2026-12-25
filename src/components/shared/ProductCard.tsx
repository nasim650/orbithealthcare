'use client'

import Image from 'next/image'
import { useState } from 'react'
import { ArrowUpRight, Eye, Heart, ShoppingCart } from 'lucide-react'
import { toast } from 'sonner'
import { useAppStore } from '@/lib/store'
import { formatPrice } from '@/lib/utils'
import type { Product } from '@/lib/home-data'

export function ProductCardSkeleton() {
  return <div className="min-h-72 bg-muted animate-pulse rounded-2xl" />
}

export default function ProductCard({ product, list = false }: { product: Product; list?: boolean }) {
  const { navigate, addToCart, toggleWishlist, isInWishlist, openQuickView } = useAppStore()
  const [busy, setBusy] = useState(false)
  const [broken, setBroken] = useState(false)
  const price = product.discountPrice ?? product.price
  const quote = product.price <= 0 || price <= 0
  const saved = isInWishlist(product.id)
  const image = (!broken && product.images?.[0]?.url) || '/placeholder.png'
  const item = { productId: product.id, productName: product.name, price: product.price, discountPrice: product.discountPrice, image }
  const details = () => navigate('product-detail', { id: product.id })

  async function purchase() {
    if (quote) return navigate('contact', { quote: true, product: product.name })
    setBusy(true)
    try {
      await addToCart({ ...item, unit: product.unit, quantity: 1, stock: product.stock })
      toast.success(product.name + ' added to cart')
    } catch {
      toast.error('Unable to add this product. Check availability and try again.')
    } finally { setBusy(false) }
  }

  return <article className={'relative group border border-[#dae6e4] hover:border-[#80bdb0] transition rounded-2xl overflow-hidden bg-white flex h-full ' + (list ? 'flex-row items-center' : 'flex-col')}>
    <button onClick={details} className={'block relative bg-white shrink-0 ' + (list ? 'w-1/3 h-36 md:h-52' : 'w-full aspect-[1.5]')} aria-label={'View ' + product.name}>
      <Image src={image} alt={product.name} fill className="object-contain p-3 sm:p-5 transition-transform duration-300 group-hover:scale-105" sizes="(max-width: 767px) 50vw, 33vw" onError={() => setBroken(true)} />
    </button>
    <div className="absolute top-2 right-2 flex flex-col gap-2">
      <button aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={saved} className="bg-white/95 border rounded-full p-2 text-primary" onClick={async () => {
        await toggleWishlist(item)
        toast.success(saved ? 'Removed from wishlist' : 'Product saved')
      }}><Heart size={16} className={saved ? 'fill-current' : ''} /></button>
      {!quote && <button aria-label="Quick view" onClick={() => openQuickView(product.id)} className="bg-white border rounded-full p-2 text-primary"><Eye size={16} /></button>}
    </div>
    <div className={'flex flex-col flex-1 p-3 sm:p-5 ' + (list ? 'pr-11!' : 'border-t border-[#edf2f2]')}>
      <p className="text-[11px] md:text-xs font-medium text-primary mb-1.5">{product.category?.name}</p>
      <h3 className="text-[15px] leading-snug sm:text-xl font-semibold tracking-tight mb-2"><button className="text-left hover:underline" onClick={details}>{product.name}</button></h3>
      <p className="hidden sm:block text-sm leading-relaxed text-muted-foreground mb-4">{product.shortDescription}</p>
      {!quote && <p className="font-bold my-2">{formatPrice(price)} {price < product.price && <del className="text-sm font-normal text-muted-foreground">{formatPrice(product.price)}</del>} / {product.unit}</p>}
      <div className="mt-auto flex flex-wrap gap-2 justify-between items-center pt-2 sm:pt-4">
        <button className="text-sm text-primary font-semibold hidden sm:flex gap-1 items-center" onClick={details}>View details <ArrowUpRight size={16} /></button>
        <button onClick={purchase} disabled={busy || (!quote && product.stock <= 0)} className="w-full sm:w-auto disabled:opacity-50 bg-[#e4f6f1] text-[#006c55] hover:bg-primary hover:text-white rounded-lg px-2.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5">
          {!quote && <ShoppingCart size={15} />}{quote ? 'Request a quote' : product.stock <= 0 ? 'Out of stock' : busy ? 'Adding…' : 'Add to cart'}
        </button>
      </div>
    </div>
  </article>
}
