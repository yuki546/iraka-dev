import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/** 検索クローラー向けの robots.txt を生成する */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
