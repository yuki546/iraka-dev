import { describe, expect, it } from "vitest";
import { site } from "@/lib/site";
import { buildWorkMetadata } from "@/lib/works/metadata";

describe("buildWorkMetadata", () => {
  it("summary がある実績では見出しと実績名から title を、summary から description を返す", () => {
    expect(
      buildWorkMetadata(
        {
          name: "見本の会社A",
          headline: "見本の個別見出し",
          summary: "見本の概要説明です。",
        },
        site.description,
      ),
    ).toEqual({
      title: "見本の個別見出し（見本の会社A）",
      description: "見本の概要説明です。",
    });
  });

  it("summary が未設定の実績では undefined を返さずサイト共通の説明文を使う", () => {
    expect(
      buildWorkMetadata(
        {
          name: "見本の会社B",
          headline: "概要なしの見本見出し",
          summary: undefined,
        },
        site.description,
      ),
    ).toEqual({
      title: "概要なしの見本見出し（見本の会社B）",
      description: site.description,
    });
  });
});
