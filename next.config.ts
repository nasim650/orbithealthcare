import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
    // Local product/category art is repo-controlled SVG (~800B decorative
    // files under /images). SVG uploads are banned at the API layer and no
    // legacy SVGs exist in public/uploads, so allowing them here is safe.
    // The CSP strips script execution from optimizer-served SVGs (Next's
    // documented hardening pattern for dangerouslyAllowSVG).
    dangerouslyAllowSVG: true,
    contentSecurityPolicy:
      "default-src 'none'; script-src 'none'; script-src-elem 'none'; style-src 'unsafe-inline';",
  },
};

export default nextConfig;
