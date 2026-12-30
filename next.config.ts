import type { NextConfig } from "next";
import { SITES_NOT_FOUND_REWRITE_PATH } from "./lib/sites/access";
import { LEGACY_WORK_REDIRECTS } from "./lib/works/redirects";

const PRIVATE_NO_INDEX_HEADERS = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  {
    key: "Cache-Control",
    value: "private, no-cache, no-store, max-age=0, must-revalidate",
  },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  logging: {
    incomingRequests: {
      // 開発サーバーのコンソールにプレビュー用シークレット・draftKey・限定公開キーが出力されないようにする
      ignore: [
        /^\/api\/draft(?:\b|\/|\?)/,
        /^\/sites(?:\b|\/|\?)/,
        /^\/__sites_not_found__/,
      ],
    },
  },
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
    // 同一キーは後の規則が優先されるため、限定公開ページ（404 rewrite 先を含む）と下書き API は共通規則の後ろに置く
    {
      source: "/sites/:path*",
      headers: PRIVATE_NO_INDEX_HEADERS,
    },
    {
      source: SITES_NOT_FOUND_REWRITE_PATH,
      headers: PRIVATE_NO_INDEX_HEADERS,
    },
    {
      source: "/api/draft/:path*",
      headers: PRIVATE_NO_INDEX_HEADERS,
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
