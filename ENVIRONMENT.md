# Orbit Healthcare configuration

The application and Prisma use the project root `.env`. See `.env.example` for variable names. The seed also loads `.env.orbit-seed`. Keep both local files out of Git.

| Setting | Use |
| --- | --- |
| ORBIT_DATABASE_ENABLED | Defaults to false. Enable only for a configured Orbit database. Prisma CLI migrations use their URLs independently of this flag. |
| DATABASE_URL | Runtime PostgreSQL connection |
| DIRECT_URL | Direct PostgreSQL connection to the same store for migration commands |
| NEXT_PUBLIC_APP_URL, APP_URL | Canonical storefront URL and payment callback origin |
| JWT_SECRET, OTP_SECRET | Separate random secrets, at least 32 characters each |
| ORBIT_ADMIN_EMAIL, ORBIT_ADMIN_PASSWORD | Initial administrator, seed only |
| ORBIT_CUSTOMER_EMAIL, ORBIT_CUSTOMER_PASSWORD | Initial customer, seed only |
| REDIS_URL | Optional Redis cache and rate limiting |
| CLOUDINARY_* | Optional media upload service |
| SMS_GATEWAY_* and SMS_SENDER_ID | Phone verification and password reset service |
| SSLCOMMERZ_* | Gateway credentials and callback configuration when online payments are enabled |

Seed passwords must be unique and at least 16 characters. Never use a public variable for a password or a private key.
