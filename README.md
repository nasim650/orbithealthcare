# Orbit Healthcare

Laboratory analyzers, equipment and reagents for institutional buyers in Bangladesh. This project uses Next.js App Router, TypeScript, Tailwind, Zustand, TanStack Query and Prisma with PostgreSQL.

## Preview the catalog

Use Node.js 22.18 or newer. From a fresh checkout, run `npm ci` followed by `npm run db:generate`. Run `npm run dev` and open [the local storefront](http://localhost:3000).

The catalog works without a database by default. It includes three categories, nine product photos, search, product details, wishlists and policy pages. Requests for quotes are prefilled with the selected product. Preview mode disables submission, accounts, payments and order changes. The phone link remains available.

## Connect a new store

1. Use a new, empty PostgreSQL database. Set both `DATABASE_URL` and `DIRECT_URL` in the root `.env` to the new database. Use its direct connection for migrations. Review the other environment settings, including the public URL, JWT and OTP secrets, payment, SMS, Redis and media credentials. Remove inherited values for unused services.
2. Keep seed emails and unique passwords in the ignored `.env.orbit-seed` file or the environment. The four variable names appear in `.env.example`. The included local accounts use reserved test email addresses. Use real administrative contact details before public launch.
3. Once the target is verified, run `npm run db:deploy` to apply the PostgreSQL migrations. Enable `ORBIT_DATABASE_ENABLED=true` and run `npm run db:seed` once. Restart the application. The seed runs in a transaction, skips an initialized Orbit store and refuses to overwrite existing accounts, products or orders. The build never runs migrations or seeds.
4. Sign in as the administrator. Check the catalog and site settings, approve the policy text and review the delivery fees before opening online orders.

## Sales workflow

- A price of zero marks a product for quotation. Its public page offers a quote request and phone contact. The cart and order API reject unpriced items.
- A positive BDT price with stock enables online ordering. The unit is a piece of equipment, set, kit, pack, bottle or liter.
- Inquiries appear under Contact Messages. The subject for quote requests is “Quotation Request”. No email address or social profile is published by default.
- Shipping defaults for online orders are inherited from the checkout. Standard delivery costs ৳60, express costs ৳120, and standard shipping is waived from ৳500. Quoted orders require separate delivery confirmation. Online payment is disabled initially.

## Verification

Run `npm run lint`, `npm run build` and `npm run check:orbit`. The last command checks the built storefront, catalog, public images, search and preview restrictions without opening a port or contacting a database.

See [the project structure](PROJECT_STRUCTURE.md) and [deployment notes](DEPLOYMENT.md). Earlier audit reports, design notes and the work log describe the predecessor project and are retained as history.
