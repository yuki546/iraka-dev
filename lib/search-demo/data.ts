/** 検索デモの 1 ページあたり表示件数 */
export const SEARCH_DEMO_PAGE_SIZE = 5;

/** 検索デモの分野（URL クエリ用の識別子・定義順を正規順とする） */
export const searchDemoFields = ["bridge", "river", "water", "urban"] as const;
export type SearchDemoField = (typeof searchDemoFields)[number];

export const SEARCH_DEMO_FIELD_LABELS: Readonly<
  Record<SearchDemoField, string>
> = {
  bridge: "橋梁・道路",
  river: "河川・防災",
  water: "上下水道",
  urban: "都市計画",
};

/** 検索デモの年度（URL クエリ用の識別子・定義順を正規順とする） */
export const searchDemoYears = ["2025", "2024", "2023"] as const;
export type SearchDemoYear = (typeof searchDemoYears)[number];

export const SEARCH_DEMO_YEAR_LABELS: Readonly<Record<SearchDemoYear, string>> =
  {
    "2025": "2025年度",
    "2024": "2024年度",
    "2023": "2023年度",
  };

/** 検索デモの架空地域（実在の地名と重複しない見本表記） */
export const searchDemoAreas = ["見本A地区", "見本B地区", "見本C地区"] as const;
export type SearchDemoArea = (typeof searchDemoAreas)[number];

export interface SearchDemoItem {
  readonly id: string;
  readonly name: string;
  readonly year: SearchDemoYear;
  readonly field: SearchDemoField;
  readonly area: SearchDemoArea;
}

/**
 * 検索デモ用の架空のインフラ業務データ 14 件。
 * 名称はすべて「見本<架空対象> <業務内容>」の命名規則に統一している。
 *
 * 件数内訳（分野 × 年度）:
 * - 橋梁・道路: 2025(2) / 2024(1) / 2023(1) = 4 件
 * - 河川・防災: 2025(2) / 2024(1) / 2023(1) = 4 件
 * - 上下水道:   2025(1) / 2024(1) / 2023(1) = 3 件
 * - 都市計画:   2025(1) / 2024(2) / 2023(0) = 3 件
 * - 年度計:     2025(6) / 2024(5) / 2023(3) = 14 件
 */
export const SEARCH_DEMO_ITEMS: readonly SearchDemoItem[] = [
  {
    id: "demo-01",
    name: "見本1号橋 耐震補強詳細設計",
    year: "2025",
    field: "bridge",
    area: "見本A地区",
  },
  {
    id: "demo-02",
    name: "見本川上流 堤防点検・防災計画",
    year: "2025",
    field: "river",
    area: "見本B地区",
  },
  {
    id: "demo-03",
    name: "見本東バイパス 道路改良設計",
    year: "2025",
    field: "bridge",
    area: "見本C地区",
  },
  {
    id: "demo-04",
    name: "見本北浄水場 更新基本設計",
    year: "2025",
    field: "water",
    area: "見本A地区",
  },
  {
    id: "demo-05",
    name: "見本湾岸 高潮対策検討調査",
    year: "2025",
    field: "river",
    area: "見本C地区",
  },
  {
    id: "demo-06",
    name: "見本中央駅前 交通広場再整備計画",
    year: "2025",
    field: "urban",
    area: "見本B地区",
  },
  {
    id: "demo-07",
    name: "見本2号トンネル 定期点検調査",
    year: "2024",
    field: "bridge",
    area: "見本B地区",
  },
  {
    id: "demo-08",
    name: "見本川下流 流域治水基本設計",
    year: "2024",
    field: "river",
    area: "見本A地区",
  },
  {
    id: "demo-09",
    name: "見本南処理区 下水道耐震診断",
    year: "2024",
    field: "water",
    area: "見本C地区",
  },
  {
    id: "demo-10",
    name: "見本西地区 歩行空間整備計画",
    year: "2024",
    field: "urban",
    area: "見本A地区",
  },
  {
    id: "demo-11",
    name: "見本公園通り 景観ガイドライン策定",
    year: "2024",
    field: "urban",
    area: "見本B地区",
  },
  {
    id: "demo-12",
    name: "見本3号橋 橋梁補修設計",
    year: "2023",
    field: "bridge",
    area: "見本A地区",
  },
  {
    id: "demo-13",
    name: "見本山麓 法面防災点検調査",
    year: "2023",
    field: "river",
    area: "見本C地区",
  },
  {
    id: "demo-14",
    name: "見本東配水池 管路更新設計",
    year: "2023",
    field: "water",
    area: "見本B地区",
  },
] as const;
