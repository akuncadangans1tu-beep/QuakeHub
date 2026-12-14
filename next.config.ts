import type { NextConfig } from "next";

/**
 * QUAKEHUB_STATIC=1 → build statis penuh (untuk GitHub Pages / hosting statis).
 * Lihat scripts/build-static-data.mjs dan README untuk alurnya.
 */
const isStatic = process.env.QUAKEHUB_STATIC === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStatic
    ? {
        output: "export" as const,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
  basePath,
  assetPrefix: basePath || undefined,
  poweredByHeader: false,
  // Header kustom tidak berlaku untuk output: export.
  ...(isStatic
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
