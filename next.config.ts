import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
    // Render every image as a plain <img> with its original URL — no
    // /_next/image optimizer hop. Local repo SVGs then load directly and
    // render natively in the browser (the optimizer previously rejected
    // them with 400, leaving product/category cards imageless).
    // Cloudinary URLs already carry f_auto,q_auto transforms.
    unoptimized: true,
    // Kept as defense-in-depth if the optimizer is ever re-enabled:
    // allow SVG only with script execution stripped (Next's documented
    // hardening pattern). SVG uploads remain banned at the API layer.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy:
      "default-src 'none'; script-src 'none'; script-src-elem 'none'; style-src 'unsafe-inline';",
  },
};

export default nextConfig;
