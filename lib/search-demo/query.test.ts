import { describe, expect, it } from "vitest";
import {
  SEARCH_DEMO_ITEMS,
  SEARCH_DEMO_PAGE_SIZE,
  searchDemoAreas,
  type searchDemoFields,
  type searchDemoYears,
} from "./data";
import {
  areSearchDemoStatesEqual,
  filterSearchDemoItems,
  formatSearchDemoStatus,
  hasActiveSearchFilters,
  isDefaultSearchDemoState,
  normalizeSearchDemoFields,
  normalizeSearchDemoYears,
  normalizeSearchKeyword,
  paginateSearchDemoItems,
  parsePositivePageParam,
  parseSearchDemoFromSearchParams,
  querySearchDemo,
  serializeCommittedStateKey,
  tokenizeSearchKeyword,
} from "./query";

describe("SEARCH_DEMO_ITEMS 架空データ構成の整合性", () => {
  it("全 14 件で id が重複せず、全件の名称と地域が架空の命名規則に沿っている", () => {
    expect(SEARCH_DEMO_ITEMS).toHaveLength(14);
    expect(new Set(SEARCH_DEMO_ITEMS.map((item) => item.id)).size).toBe(14);

    for (const item of SEARCH_DEMO_ITEMS) {
      expect(item.name).toMatch(/^見本\S+\s+\S+/);
      expect(searchDemoAreas).toContain(item.area);
    }
  });

  it("分野 × 年度の件数内訳が境界値（0 / 5 / 6 / 10 / 14 件）をすべて満たす", () => {
    const countBy = (
      field: (typeof searchDemoFields)[number],
      year: (typeof searchDemoYears)[number],
    ) =>
      SEARCH_DEMO_ITEMS.filter(
        (item) => item.field === field && item.year === year,
      ).length;

    expect(countBy("bridge", "2025")).toBe(2);
    expect(countBy("bridge", "2024")).toBe(1);
    expect(countBy("bridge", "2023")).toBe(1);

    expect(countBy("river", "2025")).toBe(2);
    expect(countBy("river", "2024")).toBe(1);
    expect(countBy("river", "2023")).toBe(1);

    expect(countBy("water", "2025")).toBe(1);
    expect(countBy("water", "2024")).toBe(1);
    expect(countBy("water", "2023")).toBe(1);

    expect(countBy("urban", "2025")).toBe(1);
    expect(countBy("urban", "2024")).toBe(2);
    expect(countBy("urban", "2023")).toBe(0);

    // 5 件ちょうど（2024年度）、6 件（2025年度）、10 件ちょうど（河川・防災以外の 3 分野）
    expect(
      filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
        q: "",
        fields: [],
        years: ["2024"],
      }),
    ).toHaveLength(5);
    expect(
      filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
        q: "",
        fields: [],
        years: ["2025"],
      }),
    ).toHaveLength(6);
    expect(
      filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
        q: "",
        fields: ["bridge", "water", "urban"],
        years: [],
      }),
    ).toHaveLength(10);
  });
});

describe("URL パラメータ・入力の正規化", () => {
  it("normalizeSearchKeyword は前後空白（全角含む）のみ除去する", () => {
    expect(normalizeSearchKeyword("  設計 2025　")).toBe("設計 2025");
    expect(normalizeSearchKeyword(" 　 \t ")).toBe("");
  });

  it("tokenizeSearchKeyword は NFKC 正規化・小文字化・空白分割を行う", () => {
    expect(tokenizeSearchKeyword("　２０２５　見本ａ地区  ")).toEqual([
      "2025",
      "見本a地区",
    ]);
    expect(tokenizeSearchKeyword("   ")).toEqual([]);
  });

  it("normalizeSearchDemoFields / Years は不正値除外・重複排除・定義順整列を行う", () => {
    expect(
      normalizeSearchDemoFields([
        "urban",
        "invalid",
        "bridge",
        "urban",
        "river",
      ]),
    ).toEqual(["bridge", "river", "urban"]);

    expect(
      normalizeSearchDemoYears(["2023", "1999", "2025", "2023", "2024"]),
    ).toEqual(["2025", "2024", "2023"]);
  });

  it("parsePositivePageParam は 1 以上の厳格な正整数のみ許可する", () => {
    expect(parsePositivePageParam("1")).toBe(1);
    expect(parsePositivePageParam("3")).toBe(3);
    expect(parsePositivePageParam("99")).toBe(99);

    expect(parsePositivePageParam("0")).toBeNull();
    expect(parsePositivePageParam("-1")).toBeNull();
    expect(parsePositivePageParam("01")).toBeNull();
    expect(parsePositivePageParam("1.5")).toBeNull();
    expect(parsePositivePageParam("2abc")).toBeNull();
    expect(parsePositivePageParam(" 2")).toBeNull();
    expect(parsePositivePageParam("")).toBeNull();
    expect(parsePositivePageParam("99999999999999999999")).toBeNull();
  });

  it("parseSearchDemoFromSearchParams は URLSearchParams の不正値・重複・順不同を正規化する", () => {
    expect(
      parseSearchDemoFromSearchParams(
        new URLSearchParams(
          "q=%20%E8%A8%AD%E8%A8%88%20&field=urban,invalid,bridge,urban&year=2023,1999,2025&page=2",
        ),
      ),
    ).toEqual({
      q: "設計",
      fields: ["bridge", "urban"],
      years: ["2025", "2023"],
      page: 2,
    });

    expect(
      parseSearchDemoFromSearchParams(
        new URLSearchParams("field=invalid&page=2abc"),
      ),
    ).toEqual({
      q: "",
      fields: [],
      years: [],
      page: 1,
    });

    expect(parseSearchDemoFromSearchParams(new URLSearchParams())).toEqual({
      q: "",
      fields: [],
      years: [],
      page: 1,
    });
  });

  it("areSearchDemoStatesEqual と serializeCommittedStateKey は正規化後の同一性を判定できる", () => {
    const base = {
      q: "設計",
      fields: ["bridge", "river"] as const,
      years: ["2025"] as const,
      page: 2,
    };

    expect(
      areSearchDemoStatesEqual(base, {
        q: " 設計 ",
        fields: ["river", "bridge"],
        years: ["2025"],
        page: 2,
      }),
    ).toBe(true);

    expect(areSearchDemoStatesEqual(base, { ...base, page: 1 })).toBe(false);
    expect(areSearchDemoStatesEqual(base, { ...base, years: [] })).toBe(false);

    expect(
      serializeCommittedStateKey({
        q: "設計",
        fields: ["river", "bridge"],
        years: ["2024", "2025"],
        page: 2,
      }),
    ).toBe(
      serializeCommittedStateKey({
        q: "設計",
        fields: ["bridge", "river"],
        years: ["2025", "2024"],
        page: 2,
      }),
    );

    expect(serializeCommittedStateKey(base)).not.toBe(
      serializeCommittedStateKey({ ...base, page: 1 }),
    );
  });

  it("hasActiveSearchFilters と isDefaultSearchDemoState が初期状態を正しく判定する", () => {
    expect(hasActiveSearchFilters({ q: "", fields: [], years: [] })).toBe(
      false,
    );
    expect(
      isDefaultSearchDemoState({ q: "", fields: [], years: [], page: 1 }),
    ).toBe(true);
    expect(
      isDefaultSearchDemoState({ q: "", fields: [], years: [], page: 2 }),
    ).toBe(false);
    expect(hasActiveSearchFilters({ q: "橋", fields: [], years: [] })).toBe(
      true,
    );
  });
});

describe("検索・複数分類絞り込み（filterSearchDemoItems）", () => {
  it("条件が空のときは全 14 件を元の並びで返す", () => {
    const result = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: [],
    });
    expect(result).toHaveLength(14);
    expect(result[0]?.id).toBe("demo-01");
    expect(result[13]?.id).toBe("demo-14");
  });

  it("同一分類軸内は OR、異なる分類軸間は AND で絞り込む", () => {
    const twoFields = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: ["bridge", "river"],
      years: [],
    });
    expect(twoFields).toHaveLength(8);

    const fieldAndYear = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: ["bridge", "river"],
      years: ["2025"],
    });
    expect(fieldAndYear).toHaveLength(4);
    expect(fieldAndYear.every((item) => item.year === "2025")).toBe(true);

    const emptyCombo = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: ["urban"],
      years: ["2023"],
    });
    expect(emptyCombo).toHaveLength(0);
  });

  it("フリーワードは全角半角・大小文字を吸収し、空白区切り AND で業務名・年度・分野・地域を検索する", () => {
    // 「設計」は 6 件（2 ページ分）
    const designItems = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "設計",
      fields: [],
      years: [],
    });
    expect(designItems).toHaveLength(6);

    // 全角数字＋全角空白＋小文字アルファベット
    const multiTerm = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "２０２５　見本a地区　設計",
      fields: [],
      years: [],
    });
    expect(multiTerm.map((item) => item.id)).toEqual(["demo-01", "demo-04"]);

    // 分野ラベルでの検索
    const byFieldLabel = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "上下水道",
      fields: [],
      years: [],
    });
    expect(byFieldLabel).toHaveLength(3);
  });

  it("検索対象項目を改行で区切っているため、項目をまたいだ連結文字列には誤一致しない", () => {
    const crossField = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "詳細設計2025年度",
      fields: [],
      years: [],
    });
    expect(crossField).toHaveLength(0);
  });

  it("不正な分類識別子が含まれていても安全に無視される", () => {
    const onlyInvalid = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: ["unknown"],
      years: ["1999"],
    });
    expect(onlyInvalid).toHaveLength(14);

    const mixed = filterSearchDemoItems(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: ["unknown", "water"],
      years: [],
    });
    expect(mixed).toHaveLength(3);
  });
});

describe("ページネーション計算（paginateSearchDemoItems / querySearchDemo）", () => {
  it("14 件を 1 ページ 5 件で 3 ページに分割する", () => {
    const page1 = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: [],
      page: 1,
    });
    expect(page1.totalPages).toBe(3);
    expect(page1.currentPage).toBe(1);
    expect(page1.items).toHaveLength(SEARCH_DEMO_PAGE_SIZE);
    expect(page1.rangeStart).toBe(1);
    expect(page1.rangeEnd).toBe(5);
    expect(page1.hasPrev).toBe(false);
    expect(page1.hasNext).toBe(true);
    expect(formatSearchDemoStatus(page1)).toBe(
      "全14件中 1〜5件を表示（1 / 3ページ）",
    );

    const page2 = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: [],
      page: 2,
    });
    expect(page2.items.map((item) => item.id)).toEqual([
      "demo-06",
      "demo-07",
      "demo-08",
      "demo-09",
      "demo-10",
    ]);
    expect(page2.rangeStart).toBe(6);
    expect(page2.rangeEnd).toBe(10);
    expect(page2.hasPrev).toBe(true);
    expect(page2.hasNext).toBe(true);
    expect(formatSearchDemoStatus(page2)).toBe(
      "全14件中 6〜10件を表示（2 / 3ページ）",
    );

    const page3 = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: [],
      page: 3,
    });
    expect(page3.items.map((item) => item.id)).toEqual([
      "demo-11",
      "demo-12",
      "demo-13",
      "demo-14",
    ]);
    expect(page3.rangeStart).toBe(11);
    expect(page3.rangeEnd).toBe(14);
    expect(page3.hasPrev).toBe(true);
    expect(page3.hasNext).toBe(false);
    expect(formatSearchDemoStatus(page3)).toBe(
      "全14件中 11〜14件を表示（3 / 3ページ）",
    );
  });

  it("範囲外（大きすぎる・0 以下・NaN）のページ番号を 1..totalPages に正規化する", () => {
    const tooLarge = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: [],
      page: 99,
    });
    expect(tooLarge.currentPage).toBe(3);
    expect(tooLarge.items).toHaveLength(4);
    expect(tooLarge.hasNext).toBe(false);

    const zeroPage = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: [],
      page: 0,
    });
    expect(zeroPage.currentPage).toBe(1);

    const negativePage = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: [],
      page: -3,
    });
    expect(negativePage.currentPage).toBe(1);

    const nanPage = paginateSearchDemoItems(SEARCH_DEMO_ITEMS, Number.NaN, 14);
    expect(nanPage.currentPage).toBe(1);
  });

  it("0 件のときは totalPages=1・currentPage=1・rangeStart=0・rangeEnd=0 になる", () => {
    const empty = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: ["urban"],
      years: ["2023"],
      page: 5,
    });
    expect(empty.items).toHaveLength(0);
    expect(empty.totalMatched).toBe(0);
    expect(empty.totalPages).toBe(1);
    expect(empty.currentPage).toBe(1);
    expect(empty.rangeStart).toBe(0);
    expect(empty.rangeEnd).toBe(0);
    expect(empty.hasPrev).toBe(false);
    expect(empty.hasNext).toBe(false);
    expect(formatSearchDemoStatus(empty)).toBe(
      "該当するデータはありません（全14件中 0件）",
    );
  });

  it("絞り込み時は件数表示に全件数と現在ページが含まれる", () => {
    const filtered = querySearchDemo(SEARCH_DEMO_ITEMS, {
      q: "",
      fields: [],
      years: ["2025"],
      page: 2,
    });
    expect(filtered.totalMatched).toBe(6);
    expect(filtered.totalPages).toBe(2);
    expect(filtered.items).toHaveLength(1);
    expect(formatSearchDemoStatus(filtered)).toBe(
      "6件中 6〜6件を表示（全14件・2 / 2ページ）",
    );
  });
});
