import type { Metadata } from "next";
import type { WorkDetail } from "./schema";

export interface BuildWorkMetadataOptions {
  readonly isDraftPreview?: boolean;
}

/**
 * 実績詳細ページの title / description / canonical を組み立てる。
 * - summary がない場合は共通説明文を使う
 * - 下書きプレビュー表示時は noindex, nofollow を付与し canonical を出力しない
 */
export function buildWorkMetadata(
  work: Pick<WorkDetail, "id" | "headline" | "name" | "summary">,
  fallbackDescription: string,
  options?: BuildWorkMetadataOptions,
): Metadata {
  if (options?.isDraftPreview) {
    return {
      title: `${work.headline}（${work.name}）`,
      description: work.summary ?? fallbackDescription,
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: `${work.headline}（${work.name}）`,
    description: work.summary ?? fallbackDescription,
    alternates: {
      canonical: `/works/${work.id}`,
    },
  };
}
