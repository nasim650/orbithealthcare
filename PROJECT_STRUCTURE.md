# Orbit Healthcare project structure

| Path | Purpose |
| --- | --- |
| src/app | App Router, page metadata, styles and API routes |
| src/proxy.ts | Request guards and read-only preview routing |
| src/components/layout | Main navigation and footer |
| src/components/pages | Storefront and account screens |
| src/components/pages/admin | Catalog, orders, messages, policies and site settings |
| src/components/shared | Product cards, cart, checkout and other shared controls |
| src/lib/orbit.ts | Shared brand details, groups, banner, settings and initial policy copy |
| src/lib/catalog.json | Source for the nine catalog products used in preview and initial seed |
| src/lib/orbit-preview.ts | In-memory catalog responses |
| src/lib/home-data.ts | Server-rendered home data |
| src/lib/store.ts | Client navigation, account, cart and wishlist state |
| src/lib/db.ts | Prisma client |
| prisma/schema.prisma | PostgreSQL models |
| prisma/migrations | Versioned PostgreSQL migrations |
| prisma/seed.ts | One-time initialization of a new Orbit store |
| public/images/brand | Cover and home page photograph |
| public/images/products | Original equipment photos named by product slug |
| scripts/check-orbit.mjs | Database-free production build checks |
