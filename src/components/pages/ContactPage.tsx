'use client'

import { useState } from 'react'
import { MapPin, Phone, Mail, ArrowRight, CircleCheck } from 'lucide-react'
import { useAppStore } from '@/lib/store'
import { orbit } from '@/lib/orbit'

const subjects = ['Quotation Request', 'Product Question', 'General Inquiry', 'Delivery Issue', 'Return/Refund', 'Partnership', 'Other']

export default function ContactPage({ preview }: { preview?: boolean }) {
  const { siteConfig, pageParams, navigate } = useAppStore()
  const product = typeof pageParams.product === 'string' ? pageParams.product : ''
  const quote = Boolean(pageParams.quote)
  const phone = siteConfig?.phone || orbit.phone
  const address = siteConfig?.address || orbit.address
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (preview || loading) return
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
      })
      const body = await res.json()
      if (!res.ok || !body.success) {
        setError(Object.values(body.errors || {}).join(' ') || body.error || 'Please check your details and try again.')
      } else setSent(true)
    } catch { setError('Unable to send your request. Please try again or call us.') }
    finally { setLoading(false) }
  }

  return <section className="bg-[#f3f9f8]">
    <div className="orbit-wrap grid gap-10 lg:gap-20 lg:grid-cols-[.85fr_1.15fr] py-12 md:py-20">
      <div>
        <div className="orbit-eyebrow"><span />Orbit Healthcare</div>
        <h1 className="text-4xl md:text-5xl tracking-tight font-semibold mt-5">{quote ? 'Request a quote' : 'Contact our team'}</h1>
        <p className="text-muted-foreground leading-7 mt-5">Tell us what your lab needs. Include the quantity, your institution and delivery location so we can check availability and pricing.</p>
        {product && <p className="mt-5 font-semibold">{product}</p>}
        <a className="orbit-button my-7" href={'tel:' + phone}><Phone size={17} />{phone}</a>
        <p className="flex items-start gap-3"><MapPin size={20} className="shrink-0 text-primary" />{address}</p>
        {siteConfig?.email && <a href={'mailto:' + siteConfig.email} className="mt-4 flex gap-3"><Mail size={20} />{siteConfig.email}</a>}
        <button className="mt-8 flex items-center gap-2 text-primary font-semibold" onClick={() => navigate('products')}>Browse the catalog <ArrowRight size={17} /></button>
      </div>
      <div className="bg-white p-6 md:p-9 border rounded-2xl">
        {sent ? <div role="status" className="space-y-4">
          <CircleCheck className="text-primary" size={40} />
          <h2 className="text-2xl font-semibold">Request received</h2>
          <p>Thank you for contacting Orbit Healthcare. Our team will review your message.</p>
          <button className="orbit-button" onClick={() => setSent(false)}>Send another message</button>
        </div> : <form onSubmit={submit} className="grid gap-5 text-sm font-medium [&_input]:w-full [&_input]:mt-2 [&_input]:rounded-lg [&_input]:border [&_input]:p-3">
          {preview && <p role="status" className="bg-teal-50 rounded-lg px-4 py-3 text-teal-900">Catalog preview. Online requests are disabled. Call {phone} for a quote.</p>}
          <label>Your name<input name="name" autoComplete="name" minLength={2} maxLength={80} required /></label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label>Email address<input type="email" autoComplete="email" name="email" required /></label>
            <label>Phone (optional)<input type="tel" autoComplete="tel" name="phone" placeholder="01XXXXXXXXX" /></label>
          </div>
          <label>Subject<select className="mt-2 w-full p-3 rounded-lg border" name="subject" defaultValue={quote ? subjects[0] : 'General Inquiry'}>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select></label>
          <label>Message<textarea className="mt-2 p-3 w-full border rounded-lg leading-6" name="message" required minLength={10} maxLength={2000} rows={5} defaultValue={product ? 'Please send a quotation for ' + product + ', including availability and delivery options.' : ''} /></label>
          <p className="text-muted-foreground text-xs">Please omit patient information and test results.</p>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <button className="orbit-button disabled:opacity-50" disabled={preview || loading}>{loading ? 'Sending…' : 'Send request'} <ArrowRight size={16} /></button>
        </form>}
      </div>
    </div>
  </section>
}
