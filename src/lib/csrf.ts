import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Pure, dependency-free CSRF origin check — safe to import from middleware
// (proxy.ts) where heavier modules (prisma, ioredis) must not be bundled.
//
// Behavior: when a browser sends an Origin header on an unsafe method, it
// must match the request host. Requests without an Origin header (curl,
// server-to-server webhooks) pass through — they cannot carry ambient
// cookie credentials from a victim's browser.
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function checkCsrfOrigin(request: NextRequest): NextResponse | null {
  if (!UNSAFE_METHODS.has(request.method)) return null

  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (!origin || !host) return null

  try {
    const originUrl = new URL(origin)
    if (originUrl.host === host) return null
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403 })
  }

  return NextResponse.json({ success: false, error: 'CSRF validation failed' }, { status: 403 })
}
