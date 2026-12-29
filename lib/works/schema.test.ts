import { describe, expect, it } from "vitest";
import { workCovers, workKinds } from "@/lib/works/options";
import {
  findWorkDetail,
  parseWork,
  parseWorks,
  selectFeaturedWorks,
  workSchema,
} from "@/lib/works/schema";
import { PLACEHOLDER_WORK_ID } from "@/lib/works/static-params";
import sampleWorks from "@/sample-data/works.json";

function createMinimalRawWork(overrides: Record<string, unknown> = {}) {
  return {
    id: "sample-min",
    name: "見本の会社",
    kind: ["コーポレート"],
    ...overrides,
  };
}

describe("workSchema / parseWork", () => {
  it("microCMS の単一セレクト配列・繰り返し項目の fieldId・リッチテキスト・システム項目を正規化する", () => {
    const parsed = parseWork({
      id: "sample-full",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      publishedAt: "2026-01-02T00:00:00.000Z",
      revisedAt: "2026-01-02T00:00:00.000Z",
      name: "見本の個人開発アプリ",
      kind: ["個人開発"],
      note: "見本の短い説明",
      cover: ["検索と表"],
      headline: "見本の個別見出し",
      summary: "見本の概要文です。",
      lead: "見本の導入文です。",
      facts: [{ fieldId: "fact", label: "担当", value: "見本実装" }],
      links: [
        {
          fieldId: "link",
          label: "見本リンク",
          url: "https://example.com/app",
        },
      ],
      body: [
        {
          fieldId: "text",
          heading: "見本セクション",
          body: '<p onclick="alert(1)">見本の段落</p><script>alert(1)</script>',
        },
        {
          fieldId: "demo",
          demo: ["検索デモ"],
        },
      ],
    });

    expect(parsed).toEqual({
      id: "sample-full",
      name: "見本の個人開発アプリ",
      kind: "個人開発",
      note: "見本の短い説明",
      cover: "検索と表",
      headline: "見本の個別見出し",
      summary: "見本の概要文です。",
      lead: "見本の導入文です。",
      facts: [{ fieldId: "fact", label: "担当", value: "見本実装" }],
      links: [
        {
          fieldId: "link",
          label: "見本リンク",
          url: "https://example.com/app",
        },
      ],
      body: [
        {
          fieldId: "text",
          heading: "見本セクション",
          body: "<p>見本の段落</p>",
        },
        {
          fieldId: "demo",
          demo: "検索デモ",
        },
      ],
    });
    expect("createdAt" in parsed).toBe(false);
  });

  it.each([
    ["項目なし（undefined）", {}],
    [
      "null",
      {
        note: null,
        cover: null,
        headline: null,
        summary: null,
        lead: null,
        facts: null,
        links: null,
        body: null,
      },
    ],
    [
      "空文字",
      {
        note: "",
        cover: "",
        headline: "",
        summary: "",
        lead: "",
        facts: "",
        links: "",
        body: "",
      },
    ],
    [
      "空配列",
      {
        note: [],
        cover: [],
        headline: [],
        summary: [],
        lead: [],
        facts: [],
        links: [],
        body: [],
      },
    ],
  ])(
    "すべての任意項目で空値パターン（%s）を空欄として正規化する",
    (_, emptyFields) => {
      const parsed = parseWork(createMinimalRawWork(emptyFields));

      expect(parsed.note).toBeUndefined();
      expect(parsed.cover).toBeUndefined();
      expect(parsed.headline).toBeUndefined();
      expect(parsed.summary).toBeUndefined();
      expect(parsed.lead).toBeUndefined();
      expect(parsed.facts).toEqual([]);
      expect(parsed.links).toEqual([]);
      expect(parsed.body).toEqual([]);
    },
  );

  it("任意の文字列項目が空白文字やゼロ幅文字のみのときも undefined に正規化する", () => {
    const parsed = parseWork(
      createMinimalRawWork({
        note: "   ",
        headline: " \u200b\u00ad ",
        summary: " \n\t ",
        lead: "\u2060",
      }),
    );

    expect(parsed.note).toBeUndefined();
    expect(parsed.headline).toBeUndefined();
    expect(parsed.summary).toBeUndefined();
    expect(parsed.lead).toBeUndefined();
  });

  it("必須文字列項目が空白文字やゼロ幅文字のみの場合は拒否する", () => {
    expect(
      workSchema.safeParse(createMinimalRawWork({ name: " \u200b " })).success,
    ).toBe(false);
    expect(
      workSchema.safeParse(createMinimalRawWork({ id: "\u200b" })).success,
    ).toBe(false);
  });

  it.each([
    ["半角英数字・ハイフン・アンダースコア", "sample-work_01"],
    ["英数字のみ", "sample123abc"],
  ])("id に許可された文字種（%s）を受け付ける", (_, validId) => {
    expect(
      workSchema.safeParse(createMinimalRawWork({ id: validId })).success,
    ).toBe(true);
  });

  it.each([
    ["旧 URL 転送元 1", "cjp6xrngho9c"],
    ["旧 URL 転送元 1（大文字）", "CJP6XRNGHO9C"],
    ["旧 URL 転送元 2", "nx3hmpg1-4"],
    ["旧 URL 転送元 2（大文字混在）", "Nx3hMpg1-4"],
  ])("旧 URL 転送元と衝突する予約 id（%s）は拒否する", (_, reservedId) => {
    expect(
      workSchema.safeParse(createMinimalRawWork({ id: reservedId })).success,
    ).toBe(false);
  });

  it.each([
    ["スラッシュを含む", "a/b"],
    ["クエリ記号を含む", "a?b=1"],
    ["ハッシュを含む", "a#top"],
    ["途中に空白を含む", "a b"],
    ["ドットを含む", "a.b"],
    ["パーセントを含む", "a%20b"],
    ["日本語を含む", "見本id"],
  ])("URL に安全に使えない id（%s）は拒否する", (_, invalidId) => {
    expect(
      workSchema.safeParse(createMinimalRawWork({ id: invalidId })).success,
    ).toBe(false);
  });

  it("任意項目に空でない型違いの値が入った場合は拒否する", () => {
    expect(
      workSchema.safeParse(createMinimalRawWork({ note: ["配列"] })).success,
    ).toBe(false);
    expect(
      workSchema.safeParse(createMinimalRawWork({ cover: "検索と表" })).success,
    ).toBe(false);
    expect(
      workSchema.safeParse(
        createMinimalRawWork({ cover: ["検索と表", "サイトとコード"] }),
      ).success,
    ).toBe(false);
    expect(
      workSchema.safeParse(createMinimalRawWork({ facts: "文字列" })).success,
    ).toBe(false);
    expect(
      workSchema.safeParse(createMinimalRawWork({ links: "文字列" })).success,
    ).toBe(false);
  });

  it.each(["コーポレート", "サービス", "イベント"] as const)(
    "種別が「%s」のときは links 配列（未入力行や非 https URL を含む場合も）をエラーにせず空配列に置き換える",
    (kind) => {
      const withValidLinks = parseWork(
        createMinimalRawWork({
          kind: [kind],
          links: [
            {
              fieldId: "link",
              label: "見本リンク",
              url: "https://example.com",
            },
          ],
        }),
      );
      expect(withValidLinks.links).toEqual([]);

      const withIncompleteLinks = parseWork(
        createMinimalRawWork({
          kind: [kind],
          links: [
            { fieldId: "link", label: "", url: "" },
            { fieldId: "link", label: "http", url: "http://example.com" },
          ],
        }),
      );
      expect(withIncompleteLinks.links).toEqual([]);
    },
  );

  it("links の url に前後の空白がある場合は空白を除いて受け付ける", () => {
    const parsed = parseWork(
      createMinimalRawWork({
        kind: ["個人開発"],
        links: [
          {
            fieldId: "link",
            label: "見本リンク",
            url: "  https://example.com/app  ",
          },
        ],
      }),
    );

    expect(parsed.links).toEqual([
      { fieldId: "link", label: "見本リンク", url: "https://example.com/app" },
    ]);
  });

  it.each([
    ["http:// スキーム", "http://example.com"],
    ["大文字 HTTPS:// スキーム", "HTTPS://example.com"],
    ["// の無い https: 表記", "https:example.com"],
    ["スラッシュ 3 連の https:///", "https:///example.com"],
    ["ホスト無しの https://", "https://"],
    ["途中に空白を含む URL", "https://example.com/a b"],
    ["javascript: スキーム", "javascript:alert(1)"],
    ["相対パス", "/works"],
  ])("links の url が不正（%s）な場合は拒否する", (_, invalidUrl) => {
    const result = workSchema.safeParse(
      createMinimalRawWork({
        kind: ["個人開発"],
        links: [{ fieldId: "link", label: "見本リンク", url: invalidUrl }],
      }),
    );

    expect(result.success).toBe(false);
  });

  it.each([
    ["空文字", ""],
    ["改行タグのみ", "<p><br></p>"],
    ["空白と nbsp のみ", "<p>  &nbsp; \n </p>"],
    ["ゼロ幅文字・ソフトハイフンのみ", "<p>&#8203;&shy;&zwnj;&zwj;</p>"],
    ["サニタイズで全除去されるタグのみ", "<script>alert(1)</script>"],
  ])(
    "必須リッチテキスト（text.body）がサニタイズ後に空（%s）になる場合は拒否する",
    (_, body) => {
      const result = workSchema.safeParse(
        createMinimalRawWork({
          body: [{ fieldId: "text", heading: "見本見出し", body }],
        }),
      );

      expect(result.success).toBe(false);
    },
  );

  it("繰り返し項目の fieldId が欠落または不正な場合は拒否する", () => {
    expect(
      workSchema.safeParse(
        createMinimalRawWork({
          facts: [{ label: "項目", value: "内容" }],
        }),
      ).success,
    ).toBe(false);

    expect(
      workSchema.safeParse(
        createMinimalRawWork({
          kind: ["個人開発"],
          links: [
            { fieldId: "wrong", label: "文字", url: "https://example.com" },
          ],
        }),
      ).success,
    ).toBe(false);

    expect(
      workSchema.safeParse(
        createMinimalRawWork({
          body: [
            { fieldId: "unknown", heading: "見出し", body: "<p>本文</p>" },
          ],
        }),
      ).success,
    ).toBe(false);
  });

  it("parseWork 単体でも失敗時に対象 id（不明時は id=(不明)）と項目名をエラーに含める", () => {
    expect(() =>
      parseWork(createMinimalRawWork({ id: "single-bad", kind: [] })),
    ).toThrow(/\[id=single-bad\] kind/);
    expect(() => parseWork({ name: "idなし", kind: ["コーポレート"] })).toThrow(
      /\[id=\(不明\)\] id/,
    );
  });
});

describe("parseWorks", () => {
  it("不正な実績が 1 件でもあれば部分除外せず、対象 id と項目名を含むエラーで全件止める", () => {
    const rawList = [
      createMinimalRawWork({ id: "sample-ok" }),
      createMinimalRawWork({
        id: "sample-bad-url",
        kind: ["個人開発"],
        links: [{ fieldId: "link", label: "見本", url: "http://example.com" }],
      }),
    ];

    expect(() => parseWorks(rawList)).toThrow(
      /\[id=sample-bad-url\] links\.0\.url/,
    );
  });

  it("id が空または欠落している場合は配列位置と項目名 id をエラーに含める", () => {
    const rawList = [
      createMinimalRawWork({ id: "sample-ok" }),
      { id: "   ", name: "見本", kind: ["コーポレート"] },
    ];

    expect(() => parseWorks(rawList)).toThrow(/\[index=1\] id/);
  });

  it("重複する id がある場合はエラーで全件止める", () => {
    const rawList = [
      createMinimalRawWork({ id: "sample-dup", name: "見本1" }),
      createMinimalRawWork({ id: "sample-dup", name: "見本2" }),
    ];

    expect(() => parseWorks(rawList)).toThrow(/\[id=sample-dup\] id/);
  });

  it("形式違反の id（] や記号を含む値・重複含む）は生の id をエラー文に含めず配列位置で報告する", () => {
    const rawList = [
      createMinimalRawWork({ id: "ok]dummy@example.com", name: "見本1" }),
      createMinimalRawWork({ id: "ok]dummy@example.com", name: "見本2" }),
    ];

    let message = "";
    try {
      parseWorks(rawList);
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }

    expect(message).toContain("[index=0] id:");
    expect(message).toContain("[index=1] id:");
    expect(message).not.toContain("dummy@example.com");
  });

  it("配列以外の入力や null 要素も整形済みエラーとして報告する", () => {
    expect(() => parseWorks(null)).toThrow(
      /実績データの検証に失敗しました: \[\(root\)\] \(root\)/,
    );
    expect(() => parseWorks({ contents: [] })).toThrow(
      /実績データの検証に失敗しました: \[\(root\)\] \(root\)/,
    );
    expect(() => parseWorks([null])).toThrow(
      /実績データの検証に失敗しました: \[index=0\] \(root\)/,
    );
  });
});

describe("findWorkDetail / selectFeaturedWorks", () => {
  it("cover があって headline が無い実績でもスキーマ検証は通り、selectFeaturedWorks と findWorkDetail からは除外される", () => {
    const works = parseWorks([
      createMinimalRawWork({
        id: "cover-without-headline",
        cover: ["検索と表"],
        headline: "",
      }),
      createMinimalRawWork({
        id: "cover-with-headline",
        cover: ["サイトとコード"],
        headline: "詳細見出しありの見本",
      }),
      createMinimalRawWork({
        id: "headline-only",
        headline: "カバー図なしの詳細見本",
      }),
    ]);

    expect(works).toHaveLength(3);

    const featured = selectFeaturedWorks(works);
    expect(featured.map((item) => item.id)).toEqual(["cover-with-headline"]);

    expect(findWorkDetail(works, "cover-without-headline")).toBeUndefined();
    expect(findWorkDetail(works, "cover-with-headline")?.headline).toBe(
      "詳細見出しありの見本",
    );
    expect(findWorkDetail(works, "unknown-id")).toBeUndefined();
  });

  it("仮 id と同じ id を持つ実データがあっても headline の有無に応じて一貫して検索できる", () => {
    const withHeadline = parseWorks([
      createMinimalRawWork({
        id: PLACEHOLDER_WORK_ID,
        headline: "仮 id と同名の実データ見出し",
      }),
    ]);
    expect(findWorkDetail(withHeadline, PLACEHOLDER_WORK_ID)?.headline).toBe(
      "仮 id と同名の実データ見出し",
    );

    const listOnly = parseWorks([
      createMinimalRawWork({
        id: PLACEHOLDER_WORK_ID,
        headline: "",
      }),
    ]);
    expect(findWorkDetail(listOnly, PLACEHOLDER_WORK_ID)).toBeUndefined();
  });
});

describe("sample-data/works.json", () => {
  it("架空見本データがスキーマ検証を通過し、後続ページに必要なパターンと整合条件を満たす", () => {
    const works = parseWorks(sampleWorks);

    const presentKinds = new Set(works.map((work) => work.kind));
    expect(presentKinds).toEqual(new Set(workKinds));

    const worksWithCover = works.filter((work) => work.cover !== undefined);
    expect(new Set(worksWithCover.map((work) => work.cover))).toEqual(
      new Set(workCovers),
    );
    for (const work of worksWithCover) {
      expect(work.headline).toBeDefined();
    }
    expect(selectFeaturedWorks(works)).toHaveLength(worksWithCover.length);

    const detailWorks = works.filter((work) => work.headline !== undefined);
    const listOnlyWorks = works.filter((work) => work.headline === undefined);
    expect(detailWorks.length).toBeGreaterThanOrEqual(1);
    expect(listOnlyWorks.length).toBeGreaterThanOrEqual(1);

    const hasSearchDemoBlock = works.some((work) =>
      work.body.some(
        (block) => block.fieldId === "demo" && block.demo === "検索デモ",
      ),
    );
    expect(hasSearchDemoBlock).toBe(true);

    const personalWorksWithLinks = works.filter(
      (work) => work.kind === "個人開発" && work.links.length > 0,
    );
    expect(personalWorksWithLinks.length).toBeGreaterThanOrEqual(1);

    for (const work of works.filter((item) => item.kind !== "個人開発")) {
      expect(work.links).toEqual([]);
    }
  });
});
