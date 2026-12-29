import type { MetadataRoute } from "next";
import { hasWorkDetail } from "@/lib/works/detail";
import type { Work } from "@/lib/works/schema";

const STATIC_SITEMAP_PATHS = ["", "/works", "/about"] as const;

/**
 * 公開ページの sitemap エントリ一覧を組み立てる。
 * 詳細ページを持つ実績（headline あり）のみを含め、詳細 0 件時でも仮 id を含めない。
 */
export function buildSitemapEntries(
  works: readonly Pick<Work, "id" | "headline">[],
  baseUrl: string,
): MetadataRoute.Sitemap {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, "");
  const detailPaths = works
    .filter(hasWorkDetail)
    .map((work) => `/works/${work.id}`);

  return [...STATIC_SITEMAP_PATHS, ...detailPaths].map((path) => ({
    url: `${normalizedBaseUrl}${path}`,
  }));
}
