import type { NextConfig } from "next";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // The optimizer only accepts this site's own thumbnails and bundled images.
    localPatterns: [
      { pathname: "/thumbnails/**", search: "" },
      { pathname: "/_next/static/media/**", search: "" },
    ],
    minimumCacheTTL: 3600,
  },
  experimental: {
    // Revisiting a page within 30s is instant. Server Actions clear this cache when data changes.
    staleTimes: { dynamic: 30 },
  },
  // The Content-Security-Policy needs a per-request nonce, so it is set in src/proxy.ts.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ],
    }];
  },
  turbopack: {
    root: projectRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
