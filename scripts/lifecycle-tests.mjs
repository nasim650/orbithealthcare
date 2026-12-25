#!/usr/bin/env node
/**
 * Live lifecycle test suite — exercises full CRUD/upload/order flows
 * against the running app with TEST-prefixed entities on the real DB.
 *
 * Usage: node scripts/lifecycle-tests.mjs
 * Exit 0 = all passed; 1 = failures.
 *
 * Creates (then cleans up): a category, an inactive product, a coupon,
 * a registered user, an uploaded media file, and two TEST orders
 * (one cancelled, one delivered — orders cannot be deleted by design).
 */

const BASE = process.env.PROBE_BASE_URL || 'http://localhost:3000'
const ADMIN_ID = process.env.PROBE_ADMIN_ID || 'admin@orbithealthcare.test'
const ADMIN_PW = process.env.PROBE_ADMIN_PW || process.env.ORBIT_ADMIN_PASSWORD
const RUN = Date.now() // unique suffix so stale leftovers can never collide

import { PrismaClient } from '@prisma/client'
const db = new PrismaClient()

const results = []
const cleanup = [] // { label, run: async () => void }

function record(name, pass, detail = '') {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  [${detail}]` : ''}`)
}

async function req(method, path, { body, token, origin, form, headers = {} } = {}) {
  const h = { ...headers }
  if (token) h['Authorization'] = `Bearer ${token}`
  if (origin !== false) h['Origin'] = origin || BASE
  let payload
  if (form) {
    payload = form // FormData sets its own content-type
  } else if (body !== undefined) {
    h['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const res = await fetch(`${BASE}${path}`, { method, headers: h, body: payload })
  let json = null
  try { json = await res.json() } catch { /* non-json */ }
  return { status: res.status, json }
}

function itemsOf(res) {
  const d = res.json?.data
  if (Array.isArray(d)) return d
  if (Array.isArray(d?.data)) return d.data
  return []
}

const PNG_1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
)

async function main() {
  const login = await req('POST', '/api/auth/login', { body: { identifier: ADMIN_ID, password: ADMIN_PW }, origin: false })
  const admin = login.json?.data?.token
  if (!admin) { console.error('FATAL: admin login failed'); process.exit(1) }

  // ══ 1. UPLOAD CYCLE ═══════════════════════════════════════════
  {
    // negatives first
    const noAuth = await req('POST', '/api/media', { form: (() => {
      const f = new FormData(); f.append('file', new Blob([PNG_1x1], { type: 'image/png' }), 'x.png'); f.append('folder', 'test-lifecycle'); return f
    })(), origin: false })
    record('upload: unauthenticated -> 401', noAuth.status === 401, `got ${noAuth.status}`)

    const svgForm = new FormData()
    svgForm.append('file', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }), 'x.svg')
    svgForm.append('folder', 'test-lifecycle')
    const svgRes = await req('POST', '/api/media', { form: svgForm, token: admin })
    record('upload: SVG rejected -> 400', svgRes.status === 400, `got ${svgRes.status}`)

    const badForm = new FormData()
    badForm.append('file', new Blob(['not an image'], { type: 'text/plain' }), 'x.txt')
    badForm.append('folder', 'test-lifecycle')
    const badRes = await req('POST', '/api/media', { form: badForm, token: admin })
    record('upload: non-image MIME rejected -> 400', badRes.status === 400, `got ${badRes.status}`)

    // full cycle
    const form = new FormData()
    form.append('file', new Blob([PNG_1x1], { type: 'image/png' }), 'lifecycle-test.png')
    form.append('folder', 'test-lifecycle')
    form.append('alt', 'lifecycle test image')
    const up = await req('POST', '/api/media', { form, token: admin })
    const created = up.json?.data || {}
    const url = created.url || created.data?.url
    const mediaId = created.id || created.data?.id
    record('upload: create image -> 2xx with url', up.status < 300 && Boolean(url), `got ${up.status}, url=${url || 'none'}`)

    if (url) {
      const abs = url.startsWith('http') ? url : `${BASE}${url}`
      const get = await fetch(abs)
      record('upload: created URL is fetchable', get.status === 200, `got ${get.status}`)
    }
    if (mediaId) {
      cleanup.push({ label: 'media', run: () => req('DELETE', `/api/media/${mediaId}`, { token: admin }) })
      const list = await req('GET', '/api/media?folder=test-lifecycle&limit=50', { token: admin, origin: false })
      const found = itemsOf(list).some((m) => m.id === mediaId)
      record('upload: appears in media list', found, found ? '' : `list ids: ${itemsOf(list).map((m) => m.id).join(',')}`)
      const del = await req('DELETE', `/api/media/${mediaId}`, { token: admin })
      record('upload: delete -> 2xx', del.status < 300, `got ${del.status}`)
      if (url) {
        const abs = url.startsWith('http') ? url : `${BASE}${url}`
        const after = await fetch(abs)
        record('upload: URL gone after delete', after.status !== 200, `got ${after.status}`)
      }
    } else {
      record('upload: create/delete cycle', false, 'no id returned — skipping rest')
    }
  }

  // ══ 2. CATEGORY CRUD ══════════════════════════════════════════
  let categoryId = null
  {
    const create = await req('POST', '/api/categories', { body: { name: `TEST Lifecycle Cat ${RUN}` }, token: admin })
    categoryId = create.json?.data?.id
    record('category: create', create.status < 300 && Boolean(categoryId), `got ${create.status}`)
    if (categoryId) {
      cleanup.push({ label: 'category', run: () => req('DELETE', `/api/categories/${categoryId}`, { token: admin }) })

      const list = await req('GET', '/api/categories?limit=100', { origin: false })
      record('category: listed publicly', itemsOf(list).some((c) => c.id === categoryId))

      const upd = await req('PUT', `/api/categories/${categoryId}`, { body: { name: 'TEST Lifecycle Category Renamed' }, token: admin })
      record('category: update', upd.status < 300, `got ${upd.status}`)

      const del = await req('DELETE', `/api/categories/${categoryId}`, { token: admin })
      record('category: delete', del.status < 300, `got ${del.status}`)
      const listAfter = await req('GET', '/api/categories?limit=100', { origin: false })
      record('category: gone after delete', !itemsOf(listAfter).some((c) => c.id === categoryId))
      categoryId = null // cleaned
    }
  }

  // ══ 3. PRODUCT CRUD + STATUS VISIBILITY (D2) ══════════════════
  // Needs a category: create a dedicated one if section 2's was deleted.
  if (!categoryId) {
    const c = await req('POST', '/api/categories', { body: { name: `TEST Lifecycle Cat2 ${RUN}` }, token: admin })
    categoryId = c.json?.data?.id
    if (categoryId) cleanup.push({ label: 'category2', run: () => req('DELETE', `/api/categories/${categoryId}`, { token: admin }) })
  }
  let productId = null
  {
    const create = await req('POST', '/api/products', {
      body: {
        name: `TEST Lifecycle Product ${RUN}`,
        price: 100,
        unit: 'unit',
        stock: 10,
        categoryId,
        status: 'inactive',
        shortDescription: 'lifecycle test product',
      },
      token: admin,
    })
    productId = create.json?.data?.id
    record('product: create (inactive)', create.status < 300 && Boolean(productId), `got ${create.status} ${create.json?.error || ''}`)
    if (productId) {
      cleanup.push({ label: 'product', run: () => req('DELETE', `/api/products/${productId}`, { token: admin }) })

      const adminList = await req('GET', '/api/products?status=inactive&limit=50', { token: admin, origin: false })
      record('product: admin sees inactive list', itemsOf(adminList).some((p) => p.id === productId))

      const pubList = await req('GET', '/api/products?status=inactive&limit=50', { origin: false })
      record('product: public ?status=inactive leaks nothing', !itemsOf(pubList).some((p) => p.id === productId))

      const pubSearch = await req('GET', '/api/products?search=TEST%20Lifecycle&limit=20', { origin: false })
      record('product: public search excludes inactive', !itemsOf(pubSearch).some((p) => p.id === productId))

      const pubSingle = await req('GET', `/api/products/${productId}`, { origin: false })
      record('product: public single GET -> 404', pubSingle.status === 404, `got ${pubSingle.status}`)

      const adminSingle = await req('GET', `/api/products/${productId}`, { token: admin, origin: false })
      record('product: admin single GET -> 200', adminSingle.status === 200, `got ${adminSingle.status}`)
    } else {
      record('product: CRUD + visibility', false, 'create failed — skipping')
    }
  }

  // ══ 3b. ACTIVE product for cart/coupon/order flows ═══════════
  // (Cart and orders correctly refuse inactive products, so the
  // visibility product above cannot be used for purchasing flows.)
  let activeProductId = null
  {
    const create = await req('POST', '/api/products', {
      body: {
        name: `TEST Lifecycle Active Product ${RUN}`,
        price: 100,
        unit: 'unit',
        stock: 10,
        categoryId,
        status: 'active',
        shortDescription: 'lifecycle test active product',
      },
      token: admin,
    })
    activeProductId = create.json?.data?.id
    record('product: create (active, for purchase flows)', create.status < 300 && Boolean(activeProductId), `got ${create.status} ${create.json?.error || ''}`)
    if (activeProductId) {
      cleanup.push({ label: 'active-product', run: () => req('DELETE', `/api/products/${activeProductId}`, { token: admin }) })
    }
  }

  // ══ 4. COUPON LIFECYCLE (D3: apply must NOT increment) ════════
  let couponCode = `TEST${RUN.toString().slice(-9)}`
  {
    const create = await req('POST', '/api/coupons', {
      body: {
        code: couponCode,
        type: 'fixed',
        value: 10,
        usageLimit: 5,
        validFrom: new Date(Date.now() - 86400000).toISOString(),
        validTo: new Date(Date.now() + 86400000 * 30).toISOString(),
      },
      token: admin,
    })
    record('coupon: create', create.status < 300, `got ${create.status} ${create.json?.error || ''}`)
    if (create.status < 300) {
      cleanup.push({ label: 'coupon', run: () => req('DELETE', `/api/coupons/${create.json.data.id}`, { token: admin }) })

      const readCount = async () => {
        const list = await req('GET', '/api/coupons?limit=100', { token: admin, origin: false })
        const c = itemsOf(list).find((x) => x.code === couponCode)
        return c ? c.usedCount : null
      }

      const before = await readCount()
      record('coupon: initial usedCount is 0', before === 0, `got ${before}`)

      // apply-coupon requires a non-empty cart — add the ACTIVE product first
      if (activeProductId) {
        await req('POST', '/api/cart', {
          body: { productId: activeProductId, quantity: 1, sessionId: 'lifecycle_coupon_session' },
        })
      }
      const apply = await req('POST', '/api/cart/apply-coupon', {
        body: { sessionId: 'lifecycle_coupon_session', couponCode },
      })
      record('coupon: cart apply succeeds', apply.status < 300, `got ${apply.status} ${apply.json?.error || ''}`)
      const afterApply = await readCount()
      record('coupon: apply does NOT increment usedCount (D3)', afterApply === before, `before=${before} after=${afterApply}`)

      // clean the cart row created for shipping calc (may be empty-cart error — fine)
      const cartList = await req('GET', '/api/cart?sessionId=lifecycle_coupon_session', { origin: false })
      for (const it of itemsOf(cartList)) {
        await req('DELETE', `/api/cart/${it.id}?sessionId=lifecycle_coupon_session`)
      }
    } else {
      couponCode = null
    }
  }

  // ══ 5. ORDER LIFECYCLE: idempotency, stock, coupon, cancel, chain ══
  if (activeProductId) {
    // 5a. Idempotency (D6) + stock decrement + coupon claim
    const orderBody = {
      guestName: 'TEST Lifecycle Guest',
      guestPhone: '01700000009',
      guestAddress: 'Test Village, Test District, 1234',
      paymentMethod: 'cod',
      items: [{ productId: activeProductId, quantity: 1, unit: 'unit' }],
      ...(couponCode ? { couponCode } : {}),
      clientRequestId: `lifecycle-idem-${Date.now()}`,
    }
    const first = await req('POST', '/api/orders', { body: orderBody })
    const firstId = first.json?.data?.id
    record('order: guest COD create -> 201', first.status === 201 && Boolean(firstId), `got ${first.status} ${first.json?.error || ''}`)

    const second = await req('POST', '/api/orders', { body: orderBody })
    const secondId = second.json?.data?.id
    record('order: same clientRequestId deduplicates (D6)',
      second.json?.deduplicated === true && secondId === firstId,
      `dedup=${second.json?.deduplicated} sameId=${secondId === firstId} status=${second.status}`)

    if (firstId) {
      cleanup.push({ label: 'order(cancel it if still open)', run: async () => {
        await req('POST', `/api/orders/${firstId}/cancel`, { body: { reason: 'lifecycle cleanup' }, token: admin })
      } })

      // stock: 10 -> 9 after one unit sold
      const prod1 = await req('GET', `/api/products/${activeProductId}`, { token: admin, origin: false })
      const stockAfterOrder = prod1.json?.data?.stock
      record('order: stock decremented 10 -> 9', stockAfterOrder === 9, `got ${stockAfterOrder}`)

      if (couponCode) {
        const list = await req('GET', '/api/coupons?limit=100', { token: admin, origin: false })
        const c = itemsOf(list).find((x) => x.code === couponCode)
        record('order: coupon usedCount incremented exactly once (D3)', c?.usedCount === 1, `got ${c?.usedCount}`)
      }

      // 5b. Cancel via admin: stock restored, coupon released, history row (D4/D5)
      const cancel = await req('POST', `/api/orders/${firstId}/cancel`, { body: { reason: 'lifecycle test cancel' }, token: admin })
      record('order: admin cancel -> 2xx', cancel.status < 300, `got ${cancel.status} ${cancel.json?.error || ''}`)

      const prod2 = await req('GET', `/api/products/${activeProductId}`, { token: admin, origin: false })
      record('order: stock restored 9 -> 10 on cancel', prod2.json?.data?.stock === 10, `got ${prod2.json?.data?.stock}`)

      if (couponCode) {
        const list = await req('GET', '/api/coupons?limit=100', { token: admin, origin: false })
        const c = itemsOf(list).find((x) => x.code === couponCode)
        record('order: coupon released on cancel', c?.usedCount === 0, `got ${c?.usedCount}`)
      }

      const shist = await req('GET', `/api/orders/${firstId}/shist`, { token: admin, origin: false })
      const hist = itemsOf(shist)
      record('order: cancel recorded in status history', hist.some((h) => h.status === 'cancelled'), `statuses: ${hist.map((h) => h.status).join(',')}`)

      // double-cancel must be rejected (race guard)
      const cancel2 = await req('POST', `/api/orders/${firstId}/cancel`, { body: {}, token: admin })
      record('order: second cancel rejected -> 400', cancel2.status === 400, `got ${cancel2.status}`)
      const prod3 = await req('GET', `/api/products/${activeProductId}`, { token: admin, origin: false })
      record('order: no double-restock on second cancel', prod3.json?.data?.stock === 10, `got ${prod3.json?.data?.stock}`)
    }

    // 5c. Status chain on a fresh order (D8)
    const chain = await req('POST', '/api/orders', {
      body: {
        guestName: 'TEST Lifecycle Guest 2',
        guestPhone: '01700000008',
        guestAddress: 'Test Village 2, Test District, 1234',
        paymentMethod: 'cod',
        items: [{ productId: activeProductId, quantity: 1, unit: 'unit' }],
        clientRequestId: `lifecycle-chain-${Date.now()}`,
      },
    })
    const chainId = chain.json?.data?.id
    record('order: second test order created', chain.status === 201 && Boolean(chainId), `got ${chain.status}`)
    if (chainId) {
      cleanup.push({ label: 'order2', run: async () => {
        await req('POST', `/api/orders/${chainId}/cancel`, { body: { reason: 'lifecycle cleanup' }, token: admin }).catch(() => {})
      } })
      const flow = ['confirmed', 'processing', 'packed', 'ready_to_ship', 'shipped', 'out_for_delivery', 'delivered']
      let chainOk = true
      let chainDetail = ''
      for (const st of flow) {
        const put = await req('PUT', `/api/orders/${chainId}`, { body: { orderStatus: st }, token: admin })
        if (put.status >= 300) { chainOk = false; chainDetail = `${st} -> ${put.status} ${put.json?.error || ''}`; break }
      }
      record('order: full status chain pending→…→delivered (D8)', chainOk, chainDetail || flow.join('→'))

      // invalid transition must be rejected: delivered -> pending
      const bad = await req('PUT', `/api/orders/${chainId}`, { body: { orderStatus: 'pending' }, token: admin })
      record('order: invalid backward transition -> 400', bad.status === 400, `got ${bad.status}`)

      // invalid paymentStatus must be rejected (D9)
      const badPay = await req('PUT', `/api/orders/${chainId}`, { body: { paymentStatus: 'hacked' }, token: admin })
      record('order: invalid paymentStatus -> 400', badPay.status === 400, `got ${badPay.status}`)

      // loyalty refund path is only exercised when points were redeemed — skip here
    }

    // 5d. Guest without recipient details must be rejected (D9)
    const noGuest = await req('POST', '/api/orders', {
      body: { paymentMethod: 'cod', items: [{ productId: activeProductId, quantity: 1, unit: 'unit' }], clientRequestId: `lifecycle-noguest-${Date.now()}` },
    })
    record('order: guest without recipient details -> 400', noGuest.status === 400, `got ${noGuest.status}`)
  } else {
    record('order lifecycle', false, 'SKIPPED (no test product)')
  }

  // ══ 6. DEACTIVATED USER REJECTED (D11) ════════════════════════
  {
    const email = `test-lifecycle-${Date.now()}@example.com`
    const reg = await req('POST', '/api/auth/register', {
      body: { identifier: email, password: 'TestPass123!', name: 'TEST Lifecycle User' },
      origin: false,
    })
    const userId = reg.json?.data?.user?.id || reg.json?.data?.id
    record('user: register test account', reg.status < 300 && Boolean(userId), `got ${reg.status} ${reg.json?.error || ''}`)
    if (userId) {
      cleanup.push({ label: 'user', run: () => req('DELETE', `/api/users/${userId}`, { token: admin }) })

      const login = await req('POST', '/api/auth/login', { body: { identifier: email, password: 'TestPass123!' }, origin: false })
      const userToken = login.json?.data?.token
      record('user: login works while active', Boolean(userToken))

      if (userToken) {
        const me1 = await req('GET', '/api/auth/me', { token: userToken, origin: false })
        record('user: /me works while active', me1.status === 200, `got ${me1.status}`)

        const deactivate = await req('PUT', `/api/users/${userId}`, { body: { isActive: false }, token: admin })
        record('user: admin deactivates', deactivate.status < 300, `got ${deactivate.status}`)

        const me2 = await req('GET', '/api/auth/me', { token: userToken, origin: false })
        record('user: /me rejected after deactivation (D11)', me2.status === 401, `got ${me2.status}`)

        const reactivate = await req('PUT', `/api/users/${userId}`, { body: { isActive: true }, token: admin })
        record('user: reactivate for cleanup', reactivate.status < 300, `got ${reactivate.status}`)
      }
    }
  }

  // ══ CLEANUP (best effort for anything left) ═══════════════════
  // Orders cannot be deleted via the API (by design) and they FK-restrict
  // product/category deletion — purge TEST orders (and dependents) directly
  // so the suite leaves zero artifacts behind.
  try {
    const orders = await db.order.findMany({
      where: { guestName: { startsWith: 'TEST Lifecycle' } },
      select: { id: true },
    })
    const ids = orders.map((o) => o.id)
    if (ids.length > 0) {
      await db.$transaction([
        db.payment.deleteMany({ where: { orderId: { in: ids } } }),
        db.deliveryLabel.deleteMany({ where: { orderId: { in: ids } } }),
        db.orderStatusHistory.deleteMany({ where: { orderId: { in: ids } } }),
        db.printQueue.deleteMany({ where: { orderId: { in: ids } } }),
        db.orderItem.deleteMany({ where: { orderId: { in: ids } } }),
        db.order.deleteMany({ where: { id: { in: ids } } }),
      ])
      console.log(`purged ${ids.length} TEST order(s) with dependents`)
    }
    // Session cart row (response-shape-independent cleanup)
    await db.cartItem.deleteMany({ where: { sessionId: 'lifecycle_coupon_session' } })
  } catch (e) {
    console.warn('TEST order purge failed:', e.message)
  }

  for (const c of cleanup.reverse()) {
    try { await c.run() } catch { /* best effort */ }
  }
  await db.$disconnect()
  // verify test product really gone
  if (productId) {
    const gone = await req('GET', `/api/products/${productId}`, { token: admin, origin: false })
    record('cleanup: test product deleted', gone.status === 404, `got ${gone.status}`)
  }

  const failed = results.filter((r) => !r.pass)
  console.log(`\n${results.length - failed.length}/${results.length} passed${failed.length ? `, ${failed.length} FAILED` : ''}`)
  process.exit(failed.length ? 1 : 0)
}

main().catch((e) => {
  console.error('SUITE ERROR:', e.message)
  process.exit(2)
})
