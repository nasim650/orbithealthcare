# Orbit Healthcare installation

Use a current Node.js release with TypeScript stripping support (22.18 or later) and npm. Install dependencies for the operating system that will run the project. Native packages for Next.js, Prisma, Tailwind and Sharp are platform specific.

```sh
npm ci
npm run db:generate
npm run dev
```

Open [the local catalog](http://localhost:3000). A database is optional for preview. For real orders, accounts and quote submissions, follow [the new store setup](README.md#connect-a-new-store).

```sh
npm run lint
npm run build
npm run check:orbit
```
