import { MetadataRoute } from 'next'

// The app is a single-route SPA: navigation is client-state (zustand
// currentPage) and does not change the URL. Only "/" is a real, crawlable
// route — every other path 404s for crawlers, so listing them (as earlier
// versions did) advertised 1000+ dead URLs to search engines.
// When real URL routing is introduced, extend this list to match.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    'https://khatikhadyo.com'
  ).replace(/\/$/, '')

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
  ]
}
