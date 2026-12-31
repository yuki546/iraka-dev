import type { MetadataRoute } from "next";
import { buildSitemapEntries } from "@/lib/seo";
import { site } from "@/lib/site";
import { getWorks } from "@/lib/works";

/** 公開ページの sitemap.xml を生成する（getWorks のキャッシュと works タグを引き継ぐ） */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemapEntries(await getWorks(), site.url);
}
