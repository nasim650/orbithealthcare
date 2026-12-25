'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { ChevronDown, Heart, MapPin, Menu, Phone, Search, ShoppingCart, Truck, UserRound, X } from 'lucide-react'
import { useAppStore, type PageName } from '@/lib/store'
import type { Category } from '@/lib/home-data'
import { orbit } from '@/lib/orbit'

type Suggestion = { id: string; name: string; image?: string }

export default function Navbar({ categories }: { categories: Category[] }) {
  const { navigate, siteConfig, currentPage, totalItems, setCartOpen, user, logout, wishlistItems } = useAppStore()
  const [panel, setPanel] = useState('')
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const header = useRef<HTMLElement>(null)
  const phone = siteConfig?.phone || orbit.phone
  const toggle = (name: string) => setPanel(prev => prev === name ? '' : name)
  const go = (page: PageName, params?: Record<string, unknown>) => {
    setPanel('')
    setQuery('')
    navigate(page, params)
  }

  useEffect(() => {
    const dismiss = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setPanel('')
    }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel('') }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) return
      try {
        const res = await fetch('/api/products/suggestions?q=' + encodeURIComponent(query.trim()), { signal: controller.signal })
        const response = await res.json()
        if (!controller.signal.aborted) setSuggestions(response.data?.products ?? [])
      } catch { /* Search submit still works if autocomplete is unavailable. */ }
    }, 180)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query])

  const categoryLinks = <>
    <button onClick={() => go('products')}>All products</button>
    {categories.filter(c => c.showInMenu !== false).map(c =>
      <button key={c.id} onClick={() => go('products', { category: c.slug })}>{c.name}</button>)}
  </>
  const accountLinks = user ? <>
    {user.role === 'admin' && <button onClick={() => go('admin-dashboard')}>Admin dashboard</button>}
    <button onClick={() => go('profile')}>My account</button>
    <button onClick={() => go('orders')}>My orders</button>
    <button onClick={() => { logout(); go('home') }}>Sign out</button>
  </> : <><button onClick={() => go('login')}>Sign in</button><button onClick={() => go('register')}>Create account</button></>

  return <header ref={header} className="relative bg-white z-40 border-b border-[#deebe8]">
    <div className="bg-[#083e38] text-white text-xs md:text-[13px]">
      <div className="orbit-wrap flex items-center gap-6 h-9">
        <a href={'tel:' + phone} className="flex gap-2 items-center"><Phone size={14} />{phone}</a>
        <span className="hidden md:flex items-center gap-2 text-emerald-50/90"><MapPin size={14} />{siteConfig?.address || orbit.address}</span>
        <button className="ml-auto flex gap-2 items-center" onClick={() => go('order-tracking')}><Truck size={15} />Track order</button>
      </div>
    </div>
    {siteConfig?.announcementEnabled && siteConfig.announcementText &&
      <p className="text-sm py-2 bg-teal-50 text-center">{siteConfig.announcementText}</p>}
    <div className="orbit-wrap flex h-[70px] md:h-[86px] items-center justify-between gap-4 relative">
      <button className="shrink-0 w-[168px] sm:w-[216px] lg:w-[240px]" onClick={() => go('home')} aria-label="Orbit Healthcare home">
        <Image src={siteConfig?.logo || orbit.logo} alt={siteConfig?.siteName || orbit.name} width={718} height={144} className="w-full h-auto max-h-14 object-contain" />
      </button>
      <nav className="hidden lg:flex gap-8 xl:gap-10 text-[15px] font-semibold items-center">
        <button className={currentPage === 'home' ? 'text-primary' : ''} onClick={() => go('home')}>Home</button>
        <div className="relative">
          <button className="flex items-center gap-1" aria-expanded={panel === 'products'} onClick={() => toggle('products')}>Products <ChevronDown size={15} /></button>
          {panel === 'products' && <div className="orbit-dropdown w-[315px] top-10 left-0">{categoryLinks}</div>}
        </div>
        <button onClick={() => go('policy', { slug: 'about' })}>About us</button>
        <button onClick={() => go('contact')}>Contact</button>
      </nav>
      <div className="flex items-center gap-3 sm:gap-5">
        <button aria-label="Search products" onClick={() => toggle('search')}><Search size={21} /></button>
        <button className="hidden sm:block relative" aria-label="Wishlist" onClick={() => go('wishlist')}><Heart size={21} />{wishlistItems.length > 0 && <span className="orbit-count">{wishlistItems.length}</span>}</button>
        <button className="hidden lg:block" aria-label="Account" onClick={() => toggle('account')}><UserRound size={21} /></button>
        <button className="relative" aria-label="Shopping cart" onClick={() => { setPanel(''); setCartOpen(true) }}>
          <ShoppingCart size={21} />{totalItems() > 0 && <span className="orbit-count">{totalItems()}</span>}
        </button>
        <button className="lg:hidden" aria-label="Menu" onClick={() => toggle('mobile')}>{panel === 'mobile' ? <X /> : <Menu />}</button>
      </div>
      {panel === 'account' && <div className="orbit-dropdown top-full right-0 w-[220px]">{accountLinks}</div>}
      {panel === 'mobile' && <div className="orbit-dropdown top-full inset-x-0">
        <button onClick={() => go('home')}>Home</button>
        {categoryLinks}
        <button onClick={() => go('policy', { slug: 'about' })}>About us</button>
        <button onClick={() => go('contact')}>Contact</button>
        <button onClick={() => go('wishlist')}>Wishlist</button>
        {accountLinks}
      </div>}
      {panel === 'search' && <div className="orbit-dropdown top-full right-0 w-full max-w-lg">
        <form className="flex gap-3 items-center p-2" onSubmit={e => { e.preventDefault(); go('products', { search: query.trim() }) }}>
          <Search size={18} /><input autoFocus placeholder="Search instruments or reagents" aria-label="Product name" className="outline-none flex-1 min-w-0" value={query} onChange={e => { setQuery(e.target.value); setSuggestions([]) }} />
          <button className="text-primary font-semibold">Search</button>
        </form>
        {suggestions.map(item => <button key={item.id} onClick={() => go('product-detail', { id: item.id })}>
          <Image src={item.image || '/placeholder.png'} width={44} height={44} className="object-contain h-11" alt="" />{item.name}
        </button>)}
      </div>}
    </div>
  </header>
}
