#!/usr/bin/env node
/**
 * API probe suite — asserts CORRECT behavior against the running app.
 *
 * Usage:
 *   node scripts/api-probes.mjs            # full suite (some probes self-skip if test data absent)
 *   node scripts/api-probes.mjs --perf     # also print timing measurements
 *
 * Exit code 0 = all executed probes passed; 1 = at least one failed.
 * Baseline runs (before fixes) are expected to FAIL on the known bugs —
 * that is the point: it documents them. Re-run after fixes to verify.
 */

const BASE = process.env.PROBE_BASE_URL || 'http://localhost:3000'
const ADMIN_ID = process.env.PROBE_ADMIN_ID || 'admin@orbithealthcare.test'
const ADMIN_PW = process.env.PROBE_ADMIN_PW || process.env.ORBIT_ADMIN_PASSWORD
const RUN_PERF = process.argv.includes('--perf')

const results = []
const perf = []

async function req(method, path, { body, token, origin, headers = {}, raw } = {}) {
  const h = { ...headers }
  if (body !== undefined) h['Content-Type'] = 'application/json'
  if (token) h['Authorization'] = `Bearer ${token}`
  if (origin) h['Origin'] = origin
  const t0 = Date.now()
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const ms = Date.now() - t0
  let json = null
  try { json = await res.json() } catch { /* non-json */ }
  return { status: res.status, json, ms, text: raw ? await res.text().catch(() => '') : undefined }
}

function record(name, pass, detail = '') {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  [${detail}]` : ''}`)
}

async function main() {
  // ── admin session ──────────────────────────────────────────────
  const login = await req('POST', '/api/auth/login', { body: { identifier: ADMIN_ID, password: ADMIN_PW } })
  const adminToken = login.json?.data?.token
  if (!adminToken) {
    console.error('FATAL: admin login failed — cannot run suite')
    process.exit(1)
  }

  // ══ SECURITY PROBES ═══════════════════════════════════════════
  {
    const r = await req('GET', '/api/addresses?userId=cms254xmi0001rmmux34misju')
    record('security: unauth addresses GET -> 401', r.status === 401, `got ${r.status}`)
  }
  {
    const r = await req('GET', '/api/users/cms254xmi0001rmmux34misju/addresses')
    record('security: unauth user addresses -> 401', r.status === 401, `got ${r.status}`)
  }
  {
    const r = await req('POST', '/api/cart', { body: {}, origin: 'https://evil.example' })
    record('security: cross-origin POST -> 403 (CSRF)', r.status === 403, `got ${r.status}`)
  }
  {
    const r = await req('GET', '/api/site-config/smtp_pass')
    record('security: unauth secret config key -> 403', r.status === 403, `got ${r.status}`)
  }
  {
    const r = await req('POST', '/api/wishlist/add-all-to-cart', { body: { sessionId: 'probe' } })
    record('security: unauth wishlist add-all -> 401', r.status === 401, `got ${r.status}`)
  }
  {
    const r = await req('PUT', '/api/reviews/cms2552wa004drmmupq2d4e1a', { body: { isApproved: true } })
    record('security: unauth review moderation PUT -> 401', r.status === 401, `got ${r.status}`)
  }
  {
    // C-7: guest order must not be readable anonymously
    const guest = await req('GET', '/api/orders?limit=50', { token: adminToken })
    const items = guest.json?.data?.data || guest.json?.data || []
    const guestOrder = Array.isArray(items) ? items.find((o) => o && !o.userId) : null
    if (guestOrder) {
      const r = await req('GET', `/api/orders/${guestOrder.id}`)
      const ok = r.status === 401 || r.status === 403
      record('security: unauth guest-order GET -> 401/403', ok, `got ${r.status}`)
    } else {
      record('security: unauth guest-order GET -> 401/403', true, 'SKIPPED (no guest order)')
    }
  }

  // ══ VALIDATION PROBES ═════════════════════════════════════════
  const probeSession = `probe_${Date.now()}`
  {
    // find an active product to add
    const prods = await req('GET', '/api/products?limit=1')
    const pid = prods.json?.data?.data?.[0]?.id
    if (pid) {
      const r = await req('POST', '/api/cart', { body: { productId: pid, quantity: -5, sessionId: probeSession } })
      record('validation: cart quantity -5 -> 400', r.status === 400, `got ${r.status}`)
      const r2 = await req('POST', '/api/cart', { body: { productId: pid, quantity: 1.5, sessionId: probeSession } })
      record('validation: cart quantity 1.5 -> 400', r2.status === 400, `got ${r2.status}`)
    } else {
      record('validation: cart quantity checks', true, 'SKIPPED (no products)')
    }
    // cleanup whatever the buggy path may have created
    const list = await req('GET', `/api/cart?sessionId=${probeSession}`)
    const items = list.json?.data || []
    for (const it of Array.isArray(items) ? items : []) {
      await req('DELETE', `/api/cart/${it.id}?sessionId=${probeSession}`)
    }
  }
  {
    const r = await req('GET', '/api/products?status=inactive&limit=50')
    const items = r.json?.data?.data || []
    const leaked = Array.isArray(items) ? items.filter((p) => p.status && p.status !== 'active') : []
    record('validation: unauth ?status=inactive leaks nothing', r.status === 200 && leaked.length === 0,
      `got ${r.status}, leaked ${leaked.length}`)
  }
  {
    const r = await req('GET', '/api/products?page=abc')
    record('validation: page=abc -> 200 (no NaN 500)', r.status === 200, `got ${r.status}`)
  }
  {
    const r = await req('GET', '/api/products?sort=price&order=garbage')
    record('validation: order=garbage -> 200 (no 500)', r.status === 200, `got ${r.status}`)
  }
  {
    const r = await req('GET', '/api/products?minPrice=abc')
    record('validation: minPrice=abc -> 200 (no NaN 500)', r.status === 200, `got ${r.status}`)
  }

  // ══ AUTH PROBES ═══════════════════════════════════════════════
  {
    const r = await req('GET', '/api/auth/me', { headers: { Cookie: `auth_token=invalid` } })
    record('auth: invalid token -> 401', r.status === 401, `got ${r.status}`)
  }

  // ══ FUNCTIONAL SMOKE ══════════════════════════════════════════
  for (const [name, path] of [
    ['smoke: /', '/'],
    ['smoke: products list', '/api/products?limit=2'],
    ['smoke: categories', '/api/categories'],
    ['smoke: banners', '/api/banners'],
    ['smoke: site-config public', '/api/site-config'],
  ]) {
    const r = await req('GET', path)
    record(name, r.status === 200, `got ${r.status}`)
  }

  // ══ PERF TIMINGS (report-only) ════════════════════════════════
  if (RUN_PERF) {
    const cases = [
      ['products normal listing', '/api/products?limit=50'],
      ['products faceted search', '/api/products?search=a&minRating=3&minDiscount=1&limit=12'],
      ['admin dashboard', '/api/admin/dashboard'],
      ['homepage categories', '/api/categories?limit=100'],
    ]
    for (const [name, path] of cases) {
      const withToken = name.startsWith('admin') ? { token: adminToken } : {}
      // warm + measured
      await req('GET', path, withToken)
      const r = await req('GET', path, withToken)
      perf.push([name, r.ms])
      console.log(`PERF  ${name}: ${r.ms}ms`)
    }
  }

  // ══ SUMMARY ═══════════════════════════════════════════════════
  const failed = results.filter((r) => !r.pass)
  console.log(`\n${results.length - failed.length}/${results.length} passed${failed.length ? `, ${failed.length} FAILED` : ''}`)
  if (RUN_PERF) console.log('PERF  ' + perf.map(([n, ms]) => `${n}=${ms}ms`).join(' | '))
  process.exit(failed.length ? 1 : 0)
}

main().catch((e) => {
  console.error('SUITE ERROR:', e.message)
  process.exit(2)
})
