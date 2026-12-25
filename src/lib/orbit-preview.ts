import { NextResponse } from 'next/server'
import products from './catalog.json'
import { categories, hero, policies, siteConfigs } from './orbit'

export const previewMode = () => process.env.ORBIT_DATABASE_ENABLED !== 'true'

const groups = categories.map(c => ({ ...c, id: c.slug, subcategories: [] }))
const catalog = products.map(p => ({
  ...p, id: p.slug, categoryId: p.category, category: groups.find(c => c.slug === p.category)!,
  status: 'active', price: 0, stock: 0, reviews: [], videos: [],
  images: [{ url: '/images/products/' + p.slug + '.jpeg', alt: p.name, isFeatured: true }],
}))

export const previewHome = {
  preview: true, banners: [{ id: 'lab', ...hero }], products: catalog, categories: groups,
}

// Allow browsing without consulting the previous shop's database or services.
// No simulated orders, successful submissions or authentication in this mode.
export function previewApi(method: string, url: URL) {
  const { pathname, searchParams: params } = url
  const ok = (data: unknown) => NextResponse.json({ success: true, data })
  const missing = () => NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
  const page = (items: unknown[]) => {
    const limit = Math.max(1, Number(params.get('limit')) || 10)
    const page = Math.max(1, Number(params.get('page')) || 1)
    return ok({ data: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) } })
  }
  if (method === 'GET') {
    if (pathname === '/api/site-config') return ok(siteConfigs)
    if (pathname === '/api/categories') return page(groups)
    if (pathname === '/api/banners') return page(previewHome.banners)
    if (['/api/reviews', '/api/cart', '/api/wishlist'].includes(pathname)) return page([])
    if (pathname.startsWith('/api/policy-pages/slug/')) {
      const policy = policies.find(p => p.slug === pathname.split('/').pop())
      return policy ? ok(policy) : missing()
    }
    const q = (params.get('search') || params.get('q') || '').toLowerCase().trim()
    const selected = (params.get('categories') || params.get('category') || params.get('categoryId'))?.split(',')
    const results = catalog.filter(p =>
      (!selected || selected.includes(p.category.slug)) &&
      [p.name, p.shortDescription, p.tags].some(s => s.toLowerCase().includes(q)))
    if (pathname === '/api/products/suggestions') return ok({
      products: results.slice(0, 5).map(p => ({ ...p, image: p.images[0].url })),
      categories: groups.filter(c => c.name.toLowerCase().includes(q)),
    })
    if (pathname === '/api/products') {
      if (params.get('inStock') === 'true' || params.has('origin') || params.has('maxPrice') ||
          ['minPrice', 'minRating', 'minDiscount'].some(k => Number(params.get(k)) > 0)) return page([])
      if (params.get('isFeatured') === 'true') return page(results.filter(p => p.isFeatured))
      return page(results)
    }
    if (pathname.startsWith('/api/products/')) {
      const item = catalog.find(p => p.id === pathname.split('/').pop())
      return item ? ok(item) : missing()
    }
  }
  return NextResponse.json({ success: false, error: 'Catalog preview only. Please call Orbit Healthcare for assistance.' }, { status: 503 })
}
