// Check a production build without a TCP listener or database connection.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { test } from 'node:test'

process.env.NODE_ENV = 'production'
process.env.ORBIT_DATABASE_ENABLED = 'false'
process.env.DATABASE_URL = process.env.DIRECT_URL = 'postgresql://127.0.0.1:1/orbit_preview'
process.env.REDIS_URL = ''
const require = createRequire(import.meta.url)
const { default: proxy } = require('../.next/server/middleware.js')
const items = require('../src/lib/catalog.json')
const base = 'http://localhost:3100'

async function preview(path, method = 'GET') {
  const { response } = await proxy({ request: {
    url: base + '/api/' + path, method, headers: { host: 'localhost:3100', origin: base },
    nextConfig: {}, requestMeta: { distDir: '.next' },
  } })
  return { status: response.status, ...await response.json() }
}

test('three categories with three original products each', async () => {
  const groups = (await preview('categories')).data.data
  const all = (await preview('products')).data.data
  assert.equal(groups.length, 3)
  assert.equal(all.length, 9)
  assert.equal(new Set(all.map(p => p.id)).size, items.length)
  for (const group of groups) {
    const products = (await preview('products?categories=' + group.slug)).data.data
    assert.equal(products.length, 3)
    for (const product of products) {
      const { data } = await preview('products/' + product.id)
      const original = items.find(p => p.slug === product.slug)
      assert.equal(original.category, group.slug)
      assert.equal(data.name, original.name)
      assert.equal(data.description, original.description)
      assert.equal(data.price, 0)
      assert.equal(data.stock, 0)
      assert.ok(existsSync(join('public', data.images[0].url)))
    }
  }
})

test('search, pagination, empty results and unavailable products', async () => {
  assert.equal((await preview('products?search=microscope')).data.data[0].name, 'Microscope')
  assert.equal((await preview('products?search=' + encodeURIComponent('সেন্ট্রিফিউজ'))).data.data[0].name, 'Centrifuge')
  assert.equal((await preview('products/suggestions?q=cbc')).data.products[0].name, 'Hematology Analyzer')
  assert.equal((await preview('products?page=3&limit=4')).data.data.length, 1)
  assert.equal((await preview('products?inStock=true')).data.data.length, 0)
  assert.equal((await preview('products/missing')).status, 404)
})

test('preview loads public settings and policies while blocking writes', async () => {
  const configs = (await preview('site-config')).data
  assert.equal(configs.find(c => c.key === 'phone').value, '01710-271838')
  for (const slug of ['about', 'quality-promise', 'delivery-policy', 'return-policy', 'terms', 'privacy']) {
    const page = await preview('policy-pages/slug/' + slug)
    assert.equal(page.data.slug, slug)
    assert.ok(page.data.content.length > 100)
  }
  for (const path of ['contact', 'orders', 'cart', 'auth/login', 'products', 'payments/sslcommerz/initiate']) {
    assert.equal((await preview(path, 'POST')).status, 503)
  }
})

test('server-rendered storefront uses only Orbit assets', async () => {
  const { createRequestResponseMocks } = require('next/dist/server/lib/mock-request')
  const NextServer = require('next/dist/server/next-server').default
  const config = require('../.next/required-server-files.json').config
  const server = new NextServer({ dev: false, dir: process.cwd(), conf: config, hostname: 'localhost', port: 3100 })
  await server.prepare()
  try {
    const chunks = []
    const { req, res } = createRequestResponseMocks({
      url: '/', headers: { host: 'localhost:3100' },
      resWriter(chunk) { chunks.push(Buffer.from(chunk)); return true },
    })
    await server.getRequestHandler()(req, res)
    const html = Buffer.concat(chunks).toString()
    assert.equal(res.statusCode, 200)
    assert.match(html, /Orbit Healthcare/)
    assert.match(html, /Request a quote/)
    assert.match(html, /Rangpur-5400/)
    for (const item of items.filter(p => p.isFeatured)) assert.ok(html.includes(item.slug))
    for (const [, src] of html.matchAll(/<img[^>]+src="([^"]+)"/g)) {
      assert.ok(existsSync(join('public', src)), src)
    }
    assert.ok(readFileSync('public/all_logo.png').length > 0)
  } finally { await server.close() }
})
