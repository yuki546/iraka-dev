import { describe, expect, it } from "vitest";
import { site } from "@/lib/site";
import { buildWorkMetadata } from "@/lib/works/metadata";

describe("buildWorkMetadata", () => {
  it("summary がある実績では title・description・canonical を返す", () => {
    expect(
      buildWorkMetadata(
        {
          id: "sample-company-a",
          name: "見本の会社A",
          headline: "見本の個別見出し",
          summary: "見本の概要説明です。",
        },
        site.description,
      ),
    ).toEqual({
      title: "見本の個別見出し（見本の会社A）",
      description: "見本の概要説明です。",
      alternates: {
        canonical: "/works/sample-company-a",
      },
    });
  });

  it("summary が未設定の実績では undefined を返さずサイト共通の説明文を使う", () => {
    expect(
      buildWorkMetadata(
        {
          id: "sample-company-b",
          name: "見本の会社B",
          headline: "概要なしの見本見出し",
          summary: undefined,
        },
        site.description,
      ),
    ).toEqual({
      title: "概要なしの見本見出し（見本の会社B）",
      description: site.description,
      alternates: {
        canonical: "/works/sample-company-b",
      },
    });
  });

  it("下書きプレビュー時は robots: noindex, nofollow を付与し canonical を含めない", () => {
    expect(
      buildWorkMetadata(
        {
          id: "sample-company-a",
          name: "見本の会社A",
          headline: "下書きの見本見出し",
          summary: "下書きの概要です。",
        },
        site.description,
        { isDraftPreview: true },
      ),
    ).toEqual({
      title: "下書きの見本見出し（見本の会社A）",
      description: "下書きの概要です。",
      robots: {
        index: false,
        follow: false,
      },
    });
  });
});
