# Orbit Healthcare deployment

Use [the new store setup](README.md#connect-a-new-store) before deploying a live storefront. Keep service credentials in private environment variables. Configure both PostgreSQL URLs, the public HTTPS origin and the correct payment callback domain.

1. Install dependencies with `npm ci`.
2. Run `npm run lint`, `npm run build` and `npm run check:orbit`.
3. Use the Next.js project root on a managed host, or run `npm start` for the standalone Node server. The build copies public images and static files to the standalone output.
4. Test login, quotation requests, admin messages, delivery settings and a priced product in the staging environment. Configure online payment credentials separately and test in sandbox mode before accepting live payments.

Run migrations explicitly against the intended target. Deployment does not reset or automatically seed the store. Exclude local environment files and raw design folders from deployment bundles.
