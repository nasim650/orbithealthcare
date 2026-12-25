# Orbit Healthcare operations

## Catalog loads but forms are unavailable

Preview mode intentionally blocks submissions and payments. Verify the two PostgreSQL URLs and migration status, then check the live flag in [the environment reference](ENVIRONMENT.md). Restart the service after a configuration change.

## Product shows “Price on request”

Set a positive price and stock in the product editor for online ordering. Keep the price at zero for equipment sold by quotation. Check Contact Messages for quote requests.

## Database maintenance

Back up the intended PostgreSQL database before changing its schema. Apply the committed migrations with `npm run db:deploy`. Seed only a new store. Use account management for subsequent account changes. Rerunning the seed will leave the current passwords unchanged.

## Build checks

Use `npm run build` and `npm run check:orbit` to check the preview. Check real submissions and payment callbacks separately on a staging database.
