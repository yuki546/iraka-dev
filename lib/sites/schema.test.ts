import { describe, expect, it } from "vitest";
import { parseWorks } from "@/lib/works/schema";
import sampleSites from "@/sample-data/sites.json";
import sampleWorks from "@/sample-data/works.json";
import { buildSiteDisplayRows, parseSites } from "./schema";

describe("parseSites / buildSiteDisplayRows", () => {
  it("架空の見本データ（URL あり 14 件＋URL なし・補足あり 1 件の計 15 件）を検証でき、すべて架空データで構成されている", () => {
    const sites = parseSites(sampleSites);
    expect(sites).toHaveLength(15);

    const withUrl = sites.filter((item) => item.url !== undefined);
    const withoutUrl = sites.filter((item) => item.url === undefined);
    expect(withUrl).toHaveLength(14);
    expect(withoutUrl).toHaveLength(1);
    expect(withoutUrl[0]?.note).toBeTruthy();

    for (const item of sites) {
      expect(item.id).toMatch(/^sample-site-\d{2}$/);
      expect(item.name).toContain("見本サイト");
      if (item.url !== undefined) {
        expect(item.url).toMatch(/^https:\/\/example\.com\/sample-site-\d{2}$/);
      }
    }

    const works = parseWorks(sampleWorks);
    const rows = buildSiteDisplayRows(sites, works);
    expect(rows).toHaveLength(15);
    expect(rows[0]).toEqual({
      id: "sample-site-01",
      name: "見本サイト01（架空コーポレートA）",
      url: "https://example.com/sample-site-01",
      publicWorkName: "見本の会社A",
    });
    // work が null の項目は publicWorkName が付与されない
    expect(rows[13]?.publicWorkName).toBeUndefined();
    // URL なし・補足あり項目
    expect(rows[14]).toEqual({
      id: "sample-site-15",
      name: "見本サイト15（架空サンプル・URL非掲載）",
      note: "見本補足：URLを置かず名称と補足のみを表示する架空サンプル項目です。",
      publicWorkName: "見本のサービスG",
    });
  });

  it("microCMS の展開済み work オブジェクトから id のみを抽出し、null / 空文字の任意項目は省略する", () => {
    const parsed = parseSites([
      {
        id: "site-a",
        name: "  見本サイトA  ",
        url: "  https://example.com/a  ",
        note: "   ",
        work: {
          id: "sample-company-a",
          name: "展開された参照先タイトル",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      },
      {
        id: "site-b",
        name: "見本サイトB",
        url: null,
        note: null,
        work: null,
      },
    ]);

    expect(parsed).toEqual([
      {
        id: "site-a",
        name: "見本サイトA",
        url: "https://example.com/a",
        workId: "sample-company-a",
      },
      {
        id: "site-b",
        name: "見本サイトB",
      },
    ]);
  });

  it("id 重複・非 https URL・空名称を拒否し、エラーメッセージに入力値（id・サイト名・URL・補足）を一切含めない", () => {
    const sensitiveId = "sensitive-client-slug-id";
    const sensitiveName = "SENSITIVE_SITE_NAME_DO_NOT_LOG";
    const sensitiveUrl = "http://sensitive-internal.example/secret-path";
    const sensitiveNote = "SENSITIVE_NOTE_DO_NOT_LOG";

    const invalidPayloads: unknown[] = [
      [
        { id: sensitiveId, name: "見本1", url: "https://example.com/1" },
        { id: sensitiveId, name: "見本2", url: "https://example.com/2" },
      ],
      [{ id: sensitiveId, name: sensitiveName, url: sensitiveUrl }],
      [{ id: sensitiveId, name: sensitiveName, url: "javascript:alert(1)" }],
      [{ id: sensitiveId, name: "   ", url: "https://example.com/ok" }],
      [
        {
          id: sensitiveId,
          name: 12345,
          url: 67890,
          note: ["not-a-string", sensitiveNote],
          work: sensitiveName,
        },
      ],
    ];

    for (const payload of invalidPayloads) {
      expect(() => parseSites(payload)).toThrowError(
        /限定公開サイトデータの検証に失敗しました/,
      );
      try {
        parseSites(payload);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        expect(message).not.toContain(sensitiveId);
        expect(message).not.toContain(sensitiveName);
        expect(message).not.toContain(sensitiveUrl);
        expect(message).not.toContain("sensitive-internal.example");
        expect(message).not.toContain(sensitiveNote);
      }
    }
  });
});
