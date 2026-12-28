import type { NextConfig } from "next";
import { LEGACY_WORK_REDIRECTS } from "./lib/works/redirects";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
  redirects: async () =>
    LEGACY_WORK_REDIRECTS.map(({ sourceId, destinationId }) => ({
      source: `/works/${sourceId}`,
      destination: `/works/${destinationId}`,
      permanent: true,
    })),
};

export default nextConfig;
