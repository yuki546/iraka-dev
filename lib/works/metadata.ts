import type { Metadata } from "next";
import type { WorkDetail } from "./schema";

/** 実績詳細ページの title / description / canonical を組み立てる（summary がない場合は共通説明文を使う） */
export function buildWorkMetadata(
  work: Pick<WorkDetail, "id" | "headline" | "name" | "summary">,
  fallbackDescription: string,
): Metadata {
  return {
    title: `${work.headline}（${work.name}）`,
    description: work.summary ?? fallbackDescription,
    alternates: {
      canonical: `/works/${work.id}`,
    },
  };
}
