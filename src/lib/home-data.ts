import { previewHome, previewMode } from './orbit-preview'
import { db } from '@/lib/db'
import { getCachedData } from '@/lib/cache'

// Homepage initial data — fetched on the server (RSC) and passed into the
// client shell so the first paint contains real content instead of an
// empty shell plus three post-hydration client fetches.
//
// Shapes mirror the public API responses HomePage used to fetch:
//   GET /api/banners            (default page/limit, active + date window)
//   GET /api/categories         (default page/limit, active subcategories)
//   GET /api/products?limit=50  (active products, newest first)

export interface Banner {
  id: string
  title: string
  subtitle?: string
  desktopImage?: string
  mobileImage?: string
  ctaText?: string
  ctaLink?: string
  link?: string
  bgColor?: string
  location?: string
}

export interface Category {
  id: string
  name: string
  slug: string
  image?: string
  icon?: string
  description?: string
  showInHome?: boolean
  showInMenu?: boolean
}

export interface Product {
  id: string
  name: string
  slug: string
  price: number
  discountPrice?: number | null
  unit: string
  stock: number
  images?: Array<{ url: string; alt?: string }>
  category?: { name: string; slug: string }
  status?: string
  isNewArrival?: boolean
  isBestSeller?: boolean
  isFeatured?: boolean
  shortDescription?: string
}

export interface HomeInitialData {
  preview?: boolean
  banners: Banner[]
  categories: Category[]
  products: Product[]
}

export async function getHomeInitialData(): Promise<HomeInitialData> {
  if (previewMode()) return previewHome
  const now = new Date()

  // Cached with the existing collection keys so the standard mutations'
  // prefix sweeps (banners*/categories*/product*) also invalidate these
  // server-render entries.
  const [banners, categories, products] = await Promise.all([
    getCachedData({ key: 'banners:home', tags: ['banners'], revalidate: 600 }, () =>
      // Public banners: active and within their date window (mirrors
      // /api/banners where clause), default limit 10, sortOrder asc.
      db.banner.findMany({
        where: {
          isActive: true,
          OR: [
            { startDate: null, endDate: null },
            { startDate: { lte: now }, endDate: { gte: now } },
            { startDate: { lte: now }, endDate: null },
            { startDate: null, endDate: { gte: now } },
          ],
        },
        orderBy: { sortOrder: 'asc' },
        take: 10,
      })
    ),

    getCachedData({ key: 'categories:home', tags: ['categories'], revalidate: 600 }, () =>
      // Categories with active subcategories, default limit 10 (mirrors
      // GET /api/categories called without params).
      db.category.findMany({
        where: { isActive: true },
        include: {
          subcategories: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
        },
        orderBy: { sortOrder: 'asc' },
        take: 10,
      })
    ),

    getCachedData({ key: 'products:home', tags: ['products'], revalidate: 600 }, () =>
      // Active products, newest first, with the relations HomePage derives
      // its sections from (mirrors GET /api/products?limit=50).
      db.product.findMany({
        where: { status: 'active' },
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          category: { select: { name: true, slug: true } },
          subcategory: true,
          reviews: { where: { isApproved: true }, select: { rating: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      })
    ),
  ])

  // Prisma returns null for absent optional strings while the client
  // interfaces use undefined — the previous API path hid this behind
  // extractItems casts, so the same boundary cast applies here.
  return {
    banners: banners as unknown as Banner[],
    categories: categories as unknown as Category[],
    products: products as unknown as Product[],
  }
}
