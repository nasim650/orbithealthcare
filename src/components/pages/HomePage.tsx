'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Phone, MapPin } from 'lucide-react'
import { useAppStore } from '@/lib/store'
import type { HomeInitialData, Banner } from '@/lib/home-data'
import { hero, orbit } from '@/lib/orbit'
import ProductCard from '@/components/shared/ProductCard'

export default function HomePage({ initialData }: { initialData?: HomeInitialData }) {
  const { navigate, siteConfig } = useAppStore()
  const [slide, setSlide] = useState(0)
  const banners = initialData?.banners.filter(b => b.location === 'hero') ?? []
  const banner: Banner = banners[slide] ?? { id: 'default', ...hero }
  const groups = initialData?.categories.filter(c => c.showInHome !== false) ?? []
  const products = initialData?.products ?? []
  const featured = products.filter(p => p.isFeatured)
  const phone = siteConfig?.phone || orbit.phone
  const isDefault = banner.title === hero.title
  const [now, setNow] = useState(() => Date.now())
  const sale = useMemo(() => {
    if (!siteConfig?.flash_sale) return null
    try {
      const config = JSON.parse(siteConfig.flash_sale)
      if (!config.enabled || !Array.isArray(config.productIds)) return null
      return {
        title: String(config.title || 'Special offers'),
        subtitle: String(config.subtitle || ''),
        productIds: config.productIds as string[],
        endsAt: Date.parse(config.endDate),
      }
    } catch { return null }
  }, [siteConfig?.flash_sale])
  const active = Boolean(sale && sale.endsAt > now)
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [active])
  const offers = active && sale
    ? sale.productIds.flatMap(id => products.filter(p => p.id === id && p.price > 0 && p.stock > 0))
    : []
  const goToBanner = () => {
    const link = banner.ctaLink || banner.link || '/products'
    if (/^https?:\/\//i.test(link)) window.location.assign(link)
    else if (link === '/contact') navigate('contact')
    else if (link.startsWith('/category/')) navigate('products', { category: link.slice(10) })
    else if (link.startsWith('/product/')) navigate('product-detail', { id: link.slice(9) })
    else navigate('products')
  }

  return (
    <>
      <section className="orbit-hero">
        <div className="orbit-photo">
          <picture>
            <source media="(max-width: 767px)" srcSet={banner.mobileImage || banner.desktopImage || orbit.hero} />
            <img src={banner.desktopImage || orbit.hero} fetchPriority="high" alt={banner.title} />
          </picture>
        </div>
        <div className="orbit-wrap">
          <div className="orbit-intro">
            <div className="orbit-eyebrow"><span /> Orbit Healthcare</div>
            <h1>{isDefault ? <>Laboratory<br />equipment <span>&amp; reagents</span></> : banner.title}</h1>
            <p>{banner.subtitle || hero.subtitle}</p>
            <div className="flex flex-wrap gap-3">
              <button className="orbit-button" onClick={goToBanner}>{banner.ctaText || hero.ctaText}<ArrowRight size={18} /></button>
              <button className="orbit-button secondary" onClick={() => navigate('contact', { quote: true })}>Request a quote</button>
            </div>
            {banners.length > 1 && <div className="flex items-center gap-3 mt-5">
              <button aria-label="Previous slide" onClick={() => setSlide((slide + banners.length - 1) % banners.length)}><ChevronLeft /></button>
              <span>{slide + 1} / {banners.length}</span>
              <button aria-label="Next slide" onClick={() => setSlide((slide + 1) % banners.length)}><ChevronRight /></button>
            </div>}
          </div>
        </div>
      </section>

      {groups.length > 0 && <section className="orbit-wrap orbit-section">
        <div className="orbit-heading">
          <h2>Shop by category</h2>
          <button onClick={() => navigate('products')}>All products <ArrowRight size={16} /></button>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {groups.map(c => (
            <button key={c.slug} className="orbit-category group" onClick={() => navigate('products', { category: c.slug })}>
              <Image src={c.image || '/placeholder.png'} alt="" width={155} height={143} />
              <span>{c.name}<ArrowUpRight className="mt-3 transition-transform group-hover:translate-x-1" size={20} /></span>
            </button>
          ))}
        </div>
      </section>}

      {sale && offers.length > 0 && <section className="orbit-wrap orbit-section pt-0!">
        <div className="orbit-heading"><h2>{sale.title}</h2></div>
        <p className="mb-5 text-muted-foreground">{sale.subtitle}</p>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
          {offers.map(product => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>}

      {products.length > 0 && <section className="orbit-wrap orbit-section pt-0!">
        <div className="orbit-heading">
          <h2>{featured.length ? 'Featured products' : 'Our products'}</h2>
          <button onClick={() => navigate('products')}>View all <ArrowRight size={16} /></button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
          {(featured.length ? featured : products).slice(0, 6).map(product => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>}

      <section className="bg-[#e7f6f1]">
        <div className="orbit-wrap py-12 flex flex-wrap gap-6 justify-between items-center">
          <div>
            <h2 className="font-semibold tracking-tight text-2xl md:text-3xl">Planning a lab purchase?</h2>
            <p className="text-slate-600 mt-2">Ask about models, compatible supplies and delivery to your institution.</p>
            <p className="flex gap-2 items-center mt-3 text-sm"><MapPin size={16} />{siteConfig?.address || orbit.address}</p>
          </div>
          <a className="orbit-button" href={'tel:' + phone}><Phone size={18} />{phone}</a>
        </div>
      </section>
    </>
  )
}
