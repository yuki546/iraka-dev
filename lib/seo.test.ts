import { describe, expect, it } from "vitest";
import { buildSitemapEntries } from "@/lib/seo";
import { site } from "@/lib/site";
import { parseWorks } from "@/lib/works/schema";
import { PLACEHOLDER_WORK_ID } from "@/lib/works/static-params";
import sampleWorks from "@/sample-data/works.json";

describe("buildSitemapEntries", () => {
  it("静的 3 ページと詳細あり（headline あり）の実績だけを出力する", () => {
    const entries = buildSitemapEntries(
      [
        { id: "sample-detail-a", headline: "見本の詳細見出し" },
        { id: "sample-list-only", headline: undefined },
        { id: "sample-detail-b", headline: "もう一つの見本見出し" },
      ],
      "https://example.com/",
    );

    expect(entries).toEqual([
      { url: "https://example.com" },
      { url: "https://example.com/works" },
      { url: "https://example.com/about" },
      { url: "https://example.com/works/sample-detail-a" },
      { url: "https://example.com/works/sample-detail-b" },
    ]);
  });

  it("詳細ありの実績が 0 件でも仮 id を出力せず静的 3 ページのみ返す", () => {
    const entries = buildSitemapEntries(
      [{ id: "sample-list-only", headline: undefined }],
      site.url,
    );

    expect(entries).toEqual([
      { url: site.url },
      { url: `${site.url}/works` },
      { url: `${site.url}/about` },
    ]);
    expect(
      entries.some((entry) => entry.url.includes(PLACEHOLDER_WORK_ID)),
    ).toBe(false);
  });

  it("架空の見本データから詳細あり 4 件のみを含め、一覧専用 3 件を除外する", () => {
    const works = parseWorks(sampleWorks);
    const entries = buildSitemapEntries(works, site.url);

    expect(entries).toEqual([
      { url: site.url },
      { url: `${site.url}/works` },
      { url: `${site.url}/about` },
      { url: `${site.url}/works/sample-company-a` },
      { url: `${site.url}/works/sample-company-b` },
      { url: `${site.url}/works/sample-service-c` },
      { url: `${site.url}/works/sample-personal-tool-d` },
    ]);
  });
});
