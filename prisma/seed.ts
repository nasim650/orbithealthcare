import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { categories, hero, orbit, policies, siteConfigs } from '../src/lib/orbit.ts'
import products from '../src/lib/catalog.json' with { type: 'json' }

const prisma = new PrismaClient()

async function main() {
  if (process.env.ORBIT_DATABASE_ENABLED !== 'true') {
    throw new Error('Preview mode. Configure the new Orbit database before seeding.')
  }
  const users = await Promise.all((['admin', 'customer'] as const).map(async role => {
    const prefix = 'ORBIT_' + role.toUpperCase()
    const email = process.env[prefix + '_EMAIL']?.trim().toLowerCase()
    const password = process.env[prefix + '_PASSWORD']
    if (!email || !password || password.length < 16) {
      throw new Error('Set ' + prefix + '_EMAIL and a unique ' + prefix + '_PASSWORD of at least 16 characters.')
    }
    return {
      email, password: await bcrypt.hash(password, 12), role, isVerified: true,
      name: role === 'admin' ? 'Orbit Healthcare Admin' : 'Orbit Healthcare Customer',
    }
  }))
  if (users[0].email === users[1].email) throw new Error('Use distinct account emails.')

  // Initialize an empty database once. A repeat run must never reset passwords,
  // replace edited products or wipe orders and customer information.
  await prisma.$transaction(async tx => {
    const identity = await tx.siteConfig.findUnique({ where: { key: 'site_name' } })
    if (identity?.value === orbit.name) {
      console.log('Orbit Healthcare is already initialized. No changes made.')
      return
    }
    if (identity || await tx.user.count() || await tx.product.count() || await tx.order.count() || await tx.siteConfig.count()) {
      throw new Error('Expected a new database. Existing data was left untouched.')
    }
    await tx.siteConfig.createMany({ data: siteConfigs })
    await tx.user.createMany({ data: users })
    await tx.policyPage.createMany({ data: policies })
    await tx.banner.create({ data: hero })
    for (const category of categories) {
      const { id: categoryId } = await tx.category.create({ data: category })
      for (const { category: slug, ...product } of products) {
        if (slug !== category.slug) continue
        await tx.product.create({
          data: {
            ...product, categoryId, price: 0, stock: 0,
            metaTitle: product.name + ' | ' + orbit.name,
            metaDescription: product.shortDescription,
            images: { create: { url: '/images/products/' + product.slug + '.jpeg', alt: product.name, isFeatured: true } },
          },
        })
      }
    }
    await tx.mediaFile.createMany({ data: [
      { name: 'Orbit Healthcare logo', url: orbit.logo, folder: 'brand', mimeType: 'image/png' },
      { name: 'Orbit Healthcare cover', url: orbit.cover, folder: 'brand', mimeType: 'image/jpeg' },
      { name: 'Laboratory equipment', url: orbit.hero, folder: 'banners', mimeType: 'image/webp' },
      ...products.map(p => ({ name: p.name, url: '/images/products/' + p.slug + '.jpeg', folder: 'products', mimeType: 'image/jpeg' })),
    ] })
    await tx.homepageSection.createMany({ data: [
      { type: 'category', title: 'Shop by category', sortOrder: 1 },
      { type: 'product_grid', title: 'Featured products', sortOrder: 2, limit: 6 },
    ] })
    await tx.menuItem.createMany({ data: [
      { label: 'Home', url: '/', sortOrder: 0 }, { label: 'Products', url: '/products', sortOrder: 1 },
      { label: 'About us', url: '/about', sortOrder: 2 }, { label: 'Contact', url: '/contact', sortOrder: 3 },
    ] })
    console.log('Prepared Orbit Healthcare accounts, products, images, menus and policies.')
  }, { timeout: 60000, isolationLevel: 'Serializable' })
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Seed failed')
  process.exitCode = 1
}).finally(() => prisma.$disconnect())
