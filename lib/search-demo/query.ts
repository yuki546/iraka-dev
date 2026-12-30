import {
  SEARCH_DEMO_FIELD_LABELS,
  SEARCH_DEMO_PAGE_SIZE,
  SEARCH_DEMO_YEAR_LABELS,
  type SearchDemoField,
  type SearchDemoItem,
  type SearchDemoYear,
  searchDemoFields,
  searchDemoYears,
} from "./data";

export interface SearchDemoFilters {
  readonly q: string;
  readonly fields: readonly SearchDemoField[];
  readonly years: readonly SearchDemoYear[];
}

export interface SearchDemoConditions extends SearchDemoFilters {
  readonly page: number;
}

export interface SearchDemoPageResult {
  readonly items: readonly SearchDemoItem[];
  readonly totalAll: number;
  readonly totalMatched: number;
  readonly totalPages: number;
  readonly currentPage: number;
  readonly rangeStart: number;
  readonly rangeEnd: number;
  readonly hasPrev: boolean;
  readonly hasNext: boolean;
}

const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/;

/** URL 保持用にフリーワードの前後の空白を除去する */
export function normalizeSearchKeyword(raw: string): string {
  return raw.trim();
}

/** 検索語を NFKC 正規化・小文字化し、空白区切りの AND 条件トークンへ分割する */
export function tokenizeSearchKeyword(keyword: string): string[] {
  const normalized = keyword.normalize("NFKC").toLowerCase().trim();
  return normalized.length > 0 ? normalized.split(/\s+/) : [];
}

/** 分野配列から不正値を除外し、重複排除のうえ定義順に整列する */
export function normalizeSearchDemoFields(
  values: readonly string[],
): SearchDemoField[] {
  const selected = new Set(values);
  return searchDemoFields.filter((field) => selected.has(field));
}

/** 年度配列から不正値を除外し、重複排除のうえ定義順に整列する */
export function normalizeSearchDemoYears(
  values: readonly string[],
): SearchDemoYear[] {
  const selected = new Set(values);
  return searchDemoYears.filter((year) => selected.has(year));
}

/** ページ番号クエリを厳格に検証する（1 以上の安全な整数のみ許可し、小数・後続文字・0・負数は null） */
export function parsePositivePageParam(raw: string): number | null {
  if (!POSITIVE_INTEGER_PATTERN.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/** 絞り込み条件（検索語・分野・年度）が 1 つ以上指定されているか判定する */
export function hasActiveSearchFilters(filters: SearchDemoFilters): boolean {
  return (
    normalizeSearchKeyword(filters.q).length > 0 ||
    normalizeSearchDemoFields(filters.fields).length > 0 ||
    normalizeSearchDemoYears(filters.years).length > 0
  );
}

/** すべての検索条件・ページ番号が初期状態か判定する */
export function isDefaultSearchDemoState(
  conditions: SearchDemoConditions,
): boolean {
  return !hasActiveSearchFilters(conditions) && conditions.page === 1;
}

/** 正規化後の 2 つの状態が同一か判定する（重複した履歴追加の抑止に使う） */
export function areSearchDemoStatesEqual(
  a: SearchDemoConditions,
  b: SearchDemoConditions,
): boolean {
  if (normalizeSearchKeyword(a.q) !== normalizeSearchKeyword(b.q)) {
    return false;
  }
  if (a.page !== b.page) {
    return false;
  }
  const fieldsA = normalizeSearchDemoFields(a.fields);
  const fieldsB = normalizeSearchDemoFields(b.fields);
  if (
    fieldsA.length !== fieldsB.length ||
    fieldsA.some((value, index) => value !== fieldsB[index])
  ) {
    return false;
  }
  const yearsA = normalizeSearchDemoYears(a.years);
  const yearsB = normalizeSearchDemoYears(b.years);
  if (
    yearsA.length !== yearsB.length ||
    yearsA.some((value, index) => value !== yearsB[index])
  ) {
    return false;
  }
  return true;
}

/** URLSearchParams から検索デモの条件を正規化して読み取る */
export function parseSearchDemoFromSearchParams(
  searchParams: URLSearchParams,
): SearchDemoConditions {
  const rawQ = searchParams.get("q") ?? "";
  const rawField = searchParams.get("field") ?? "";
  const rawYear = searchParams.get("year") ?? "";
  const rawPage = searchParams.get("page") ?? "";

  return {
    q: normalizeSearchKeyword(rawQ),
    fields: rawField ? normalizeSearchDemoFields(rawField.split(",")) : [],
    years: rawYear ? normalizeSearchDemoYears(rawYear.split(",")) : [],
    page: parsePositivePageParam(rawPage) ?? 1,
  };
}

/** 戻る／進む時の下書き同期に使う、確定状態全体（q・field・year・page）の比較キー */
export function serializeCommittedStateKey(
  conditions: SearchDemoConditions,
): string {
  return JSON.stringify([
    conditions.q,
    normalizeSearchDemoFields(conditions.fields),
    normalizeSearchDemoYears(conditions.years),
    conditions.page,
  ]);
}

/** 項目またぎの誤一致を防ぐため、検索対象の各項目を改行で区切って連結する */
function buildSearchableText(item: SearchDemoItem): string {
  return [
    item.name,
    SEARCH_DEMO_YEAR_LABELS[item.year],
    item.year,
    SEARCH_DEMO_FIELD_LABELS[item.field],
    item.area,
  ]
    .join("\n")
    .normalize("NFKC")
    .toLowerCase();
}

/** フリーワード（AND）・分野（同軸内 OR）・年度（同軸内 OR）で業務データを絞り込む */
export function filterSearchDemoItems(
  items: readonly SearchDemoItem[],
  filters: {
    readonly q: string;
    readonly fields: readonly string[];
    readonly years: readonly string[];
  },
): SearchDemoItem[] {
  const tokens = tokenizeSearchKeyword(filters.q);
  const normalizedFields = normalizeSearchDemoFields(filters.fields);
  const normalizedYears = normalizeSearchDemoYears(filters.years);
  const fieldSet = new Set<SearchDemoField>(normalizedFields);
  const yearSet = new Set<SearchDemoYear>(normalizedYears);

  return items.filter((item) => {
    if (fieldSet.size > 0 && !fieldSet.has(item.field)) {
      return false;
    }
    if (yearSet.size > 0 && !yearSet.has(item.year)) {
      return false;
    }
    if (tokens.length > 0) {
      const haystack = buildSearchableText(item);
      if (!tokens.every((token) => haystack.includes(token))) {
        return false;
      }
    }
    return true;
  });
}

/** 絞り込み済み一覧から対象ページを抽出し、範囲外や不正なページ番号を 1..totalPages に丸める */
export function paginateSearchDemoItems(
  matchedItems: readonly SearchDemoItem[],
  requestedPage: number,
  totalAll: number,
  pageSize = SEARCH_DEMO_PAGE_SIZE,
): SearchDemoPageResult {
  const safePageSize =
    Number.isSafeInteger(pageSize) && pageSize >= 1
      ? pageSize
      : SEARCH_DEMO_PAGE_SIZE;
  const totalMatched = matchedItems.length;
  const totalPages = Math.max(1, Math.ceil(totalMatched / safePageSize));
  const safeRequestedPage =
    Number.isSafeInteger(requestedPage) && requestedPage >= 1
      ? requestedPage
      : 1;
  const currentPage = Math.min(safeRequestedPage, totalPages);
  const startIndex = (currentPage - 1) * safePageSize;
  const items = matchedItems.slice(startIndex, startIndex + safePageSize);
  const rangeStart = totalMatched === 0 ? 0 : startIndex + 1;
  const rangeEnd = startIndex + items.length;

  return {
    items,
    totalAll,
    totalMatched,
    totalPages,
    currentPage,
    rangeStart,
    rangeEnd,
    hasPrev: currentPage > 1,
    hasNext: currentPage < totalPages,
  };
}

/** 絞り込みとページネーションをまとめて実行する */
export function querySearchDemo(
  allItems: readonly SearchDemoItem[],
  conditions: {
    readonly q: string;
    readonly fields: readonly string[];
    readonly years: readonly string[];
    readonly page: number;
  },
  pageSize = SEARCH_DEMO_PAGE_SIZE,
): SearchDemoPageResult {
  const matched = filterSearchDemoItems(allItems, conditions);
  return paginateSearchDemoItems(
    matched,
    conditions.page,
    allItems.length,
    pageSize,
  );
}

/** 結果件数・表示範囲・ページ数を role="status" 向けに整形する */
export function formatSearchDemoStatus(
  result: Pick<
    SearchDemoPageResult,
    | "totalAll"
    | "totalMatched"
    | "rangeStart"
    | "rangeEnd"
    | "currentPage"
    | "totalPages"
  >,
): string {
  if (result.totalMatched === 0) {
    return `該当するデータはありません（全${result.totalAll}件中 0件）`;
  }
  if (result.totalMatched === result.totalAll) {
    return `全${result.totalAll}件中 ${result.rangeStart}〜${result.rangeEnd}件を表示（${result.currentPage} / ${result.totalPages}ページ）`;
  }
  return `${result.totalMatched}件中 ${result.rangeStart}〜${result.rangeEnd}件を表示（全${result.totalAll}件・${result.currentPage} / ${result.totalPages}ページ）`;
}
