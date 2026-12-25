'use client'

import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useAppStore } from '@/lib/store'
import { sanitizeHtml } from '@/lib/sanitize'
import { policies, orbit } from '@/lib/orbit'

export default function PolicyPage({ slug: slugProp }: { slug?: string }) {
  const { pageParams, navigate } = useAppStore()
  const slug = slugProp || String(pageParams.slug || '')
  const { data } = useQuery({
    queryKey: ['policy', slug],
    queryFn: async () => {
      const response = await fetch('/api/policy-pages/slug/' + encodeURIComponent(slug))
      if (!response.ok) return null
      return (await response.json()).data
    },
  })
  const page = data || policies.find(p => p.slug === slug)
  return <article className="max-w-4xl mx-auto px-5 py-12 md:py-16">
    <div className="orbit-eyebrow"><span />Orbit Healthcare</div>
    <h1 className="my-6 text-4xl tracking-tight font-semibold">{page?.title || 'Page unavailable'}</h1>
    {slug === 'about' && <Image src={orbit.cover} width={1600} height={600} alt="Orbit Healthcare laboratory equipment and services, Rangpur" className="rounded-xl mb-7" />}
    <div className="text-slate-700 leading-7 [&_h2]:mt-7 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mb-4" dangerouslySetInnerHTML={{ __html: sanitizeHtml(page?.content || '') }} />
    <button className="orbit-button mt-5" onClick={() => navigate('contact')}>Contact our team</button>
  </article>
}
