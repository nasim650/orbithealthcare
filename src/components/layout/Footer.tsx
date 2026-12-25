'use client'

import { useAppStore } from '@/lib/store'
import { orbit, policies } from '@/lib/orbit'
import type { Category } from '@/lib/home-data'

export default function Footer({ categories }: { categories: Category[] }) {
  const { navigate, siteConfig } = useAppStore()
  const phone = siteConfig?.phone || orbit.phone
  return <footer className="orbit-footer">
    <div className="orbit-wrap">
      <div className="grid gap-9 grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr] py-12">
        <div className="col-span-2 lg:col-span-1">
          <h3 className="text-xl!">{siteConfig?.siteName || orbit.name}</h3>
          <p className="max-w-xs leading-6">{siteConfig?.description || orbit.description}</p>
          <button onClick={() => navigate('policy', { slug: 'about' })}>About us</button>
          <div className="flex flex-wrap gap-x-4">
            {Object.entries(siteConfig?.socialLinks ?? {}).map(([network, url]) => url && /^https?:\/\//.test(url) &&
              <a key={network} href={url} className="capitalize" rel="noopener noreferrer" target="_blank">{network}</a>)}
          </div>
        </div>
        <div><h3>Products</h3>
          {categories.filter(c => c.showInMenu !== false).map(c => <button key={c.id} onClick={() => navigate('products', { category: c.slug })}>{c.name}</button>)}
          <button onClick={() => navigate('products')}>All products</button>
        </div>
        <div><h3>Customer care</h3>
          {policies.slice(1).map(p => <button key={p.slug} onClick={() => navigate('policy', { slug: p.slug })}>{p.title}</button>)}
          <button onClick={() => navigate('order-tracking')}>Track order</button>
        </div>
        <div className="col-span-2 lg:col-span-1">
          <h3>Contact</h3>
          <p>{siteConfig?.address || orbit.address}</p>
          <a href={'tel:' + phone}>{phone}</a>
          {siteConfig?.email && <a href={'mailto:' + siteConfig.email}>{siteConfig.email}</a>}
          <button onClick={() => navigate('contact')}>Contact sales</button>
        </div>
      </div>
      <div className="border-t border-white/15 py-5 text-xs">© {new Date().getFullYear()} {siteConfig?.siteName || orbit.name}. All rights reserved.</div>
    </div>
  </footer>
}
