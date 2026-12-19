import { getHomeInitialData } from '@/lib/home-data'
import AppShell from '@/components/AppShell'

// Homepage data (banners, categories, products) is fetched on the server
// for every request and passed into the client shell. This removes the
// post-hydration waterfall of three client fetches and puts real content
// into the server-rendered HTML (SEO + first paint).
export const dynamic = 'force-dynamic'

export default async function Home() {
  const initialData = await getHomeInitialData()
  return <AppShell initialData={initialData} />
}
