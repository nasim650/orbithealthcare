'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

// Per Next.js's bundled TanStack Query guide: a fresh QueryClient for each
// server render (isolated server requests) and a singleton in the browser
// (preserves the cache across renders).
let browserQueryClient: QueryClient | undefined

function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') return new QueryClient()
  browserQueryClient ??= new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  })
  return browserQueryClient
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(getQueryClient)
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
