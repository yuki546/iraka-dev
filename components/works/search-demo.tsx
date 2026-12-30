"use client";

import { ChevronLeft, ChevronRight, RotateCcw, Search } from "lucide-react";
import {
  createParser,
  parseAsArrayOf,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { type FormEvent, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  SEARCH_DEMO_FIELD_LABELS,
  SEARCH_DEMO_ITEMS,
  SEARCH_DEMO_YEAR_LABELS,
  type SearchDemoField,
  type SearchDemoYear,
  searchDemoFields,
  searchDemoYears,
} from "@/lib/search-demo/data";
import {
  areSearchDemoStatesEqual,
  formatSearchDemoStatus,
  normalizeSearchDemoFields,
  normalizeSearchDemoYears,
  normalizeSearchKeyword,
  parsePositivePageParam,
  querySearchDemo,
  type SearchDemoConditions,
  type SearchDemoPageResult,
  serializeCommittedStateKey,
} from "@/lib/search-demo/query";

const parseAsPositivePage = createParser({
  parse: parsePositivePageParam,
  serialize: String,
});

const searchDemoParsers = {
  q: parseAsString.withDefault(""),
  field: parseAsArrayOf(parseAsStringLiteral(searchDemoFields)).withDefault([]),
  year: parseAsArrayOf(parseAsStringLiteral(searchDemoYears)).withDefault([]),
  page: parseAsPositivePage.withDefault(1),
};

const INITIAL_DEMO_RESULT = querySearchDemo(SEARCH_DEMO_ITEMS, {
  q: "",
  fields: [],
  years: [],
  page: 1,
});

/**
 * 業務データの検索・複数分類絞り込み・ページネーションデモ。
 * /works 一覧は履歴を増やさない replace を使うのに対し、検索デモは検索・絞り込み・
 * ページ送りの各ステップをブラウザの「戻る／進む」で辿れるよう history: "push" を使う。
 */
export function SearchDemo() {
  const [params, setParams] = useQueryStates(searchDemoParsers, {
    history: "push",
  });
  const inputRef = useRef<HTMLInputElement>(null);

  const committedQuery = normalizeSearchKeyword(params.q);
  const normalizedFields = normalizeSearchDemoFields(params.field);
  const normalizedYears = normalizeSearchDemoYears(params.year);

  const result = querySearchDemo(SEARCH_DEMO_ITEMS, {
    q: committedQuery,
    fields: normalizedFields,
    years: normalizedYears,
    page: params.page,
  });

  // 戻る／進む等で URL の確定状態全体（q・field・year・page）が変わったときのみ下書きを同期する
  const committedStateKey = serializeCommittedStateKey({
    q: committedQuery,
    fields: normalizedFields,
    years: normalizedYears,
    page: params.page,
  });
  const [draftQuery, setDraftQuery] = useState(committedQuery);
  const [prevStateKey, setPrevStateKey] = useState(committedStateKey);
  if (prevStateKey !== committedStateKey) {
    setPrevStateKey(committedStateKey);
    setDraftQuery(committedQuery);
  }

  const currentEffective: SearchDemoConditions = {
    q: committedQuery,
    fields: normalizedFields,
    years: normalizedYears,
    page: result.currentPage,
  };

  function commitConditions(next: SearchDemoConditions) {
    const normalizedNext: SearchDemoConditions = {
      q: normalizeSearchKeyword(next.q),
      fields: normalizeSearchDemoFields(next.fields),
      years: normalizeSearchDemoYears(next.years),
      page: next.page,
    };

    if (areSearchDemoStatesEqual(currentEffective, normalizedNext)) {
      return;
    }

    void setParams(
      {
        q: normalizedNext.q.length > 0 ? normalizedNext.q : null,
        field:
          normalizedNext.fields.length > 0 ? [...normalizedNext.fields] : null,
        year:
          normalizedNext.years.length > 0 ? [...normalizedNext.years] : null,
        page: normalizedNext.page > 1 ? normalizedNext.page : null,
      },
      { history: "push" },
    );
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = normalizeSearchKeyword(draftQuery);
    setDraftQuery(nextQuery);
    commitConditions({
      q: nextQuery,
      fields: normalizedFields,
      years: normalizedYears,
      page: 1,
    });
  }

  function handleFieldsChange(nextValues: string[]) {
    const nextQuery = normalizeSearchKeyword(draftQuery);
    setDraftQuery(nextQuery);
    commitConditions({
      q: nextQuery,
      fields: normalizeSearchDemoFields(nextValues),
      years: normalizedYears,
      page: 1,
    });
  }

  function handleYearsChange(nextValues: string[]) {
    const nextQuery = normalizeSearchKeyword(draftQuery);
    setDraftQuery(nextQuery);
    commitConditions({
      q: nextQuery,
      fields: normalizedFields,
      years: normalizeSearchDemoYears(nextValues),
      page: 1,
    });
  }

  function handlePageChange(targetPage: number) {
    const clampedTarget = Math.min(Math.max(1, targetPage), result.totalPages);
    commitConditions({
      q: committedQuery,
      fields: normalizedFields,
      years: normalizedYears,
      page: clampedTarget,
    });
  }

  function handleReset(focusInput = false) {
    setDraftQuery("");
    commitConditions({
      q: "",
      fields: [],
      years: [],
      page: 1,
    });
    if (focusInput) {
      inputRef.current?.focus();
    }
  }

  return (
    <SearchDemoView
      inputRef={inputRef}
      draftQuery={draftQuery}
      fields={normalizedFields}
      years={normalizedYears}
      result={result}
      onDraftQueryChange={setDraftQuery}
      onSearchSubmit={handleSearchSubmit}
      onFieldsChange={handleFieldsChange}
      onYearsChange={handleYearsChange}
      onPageChange={handlePageChange}
      onReset={() => handleReset(false)}
      onEmptyReset={() => handleReset(true)}
    />
  );
}

/** 静的 HTML 生成時（Suspense フォールバック）に初期 1 ページ目を描画する */
export function SearchDemoFallback() {
  return (
    <SearchDemoView
      draftQuery=""
      fields={[]}
      years={[]}
      result={INITIAL_DEMO_RESULT}
      isFallback
    />
  );
}

interface SearchDemoViewProps {
  readonly inputRef?: React.RefObject<HTMLInputElement | null>;
  readonly draftQuery: string;
  readonly fields: readonly SearchDemoField[];
  readonly years: readonly SearchDemoYear[];
  readonly result: SearchDemoPageResult;
  readonly isFallback?: boolean;
  readonly onDraftQueryChange?: (value: string) => void;
  readonly onSearchSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  readonly onFieldsChange?: (values: string[]) => void;
  readonly onYearsChange?: (values: string[]) => void;
  readonly onPageChange?: (page: number) => void;
  readonly onReset?: () => void;
  readonly onEmptyReset?: () => void;
}

/** 検索フォーム・複数分類・結果表・ページ送りの表示本体（フォールバック兼用） */
function SearchDemoView({
  inputRef,
  draftQuery,
  fields,
  years,
  result,
  isFallback = false,
  onDraftQueryChange,
  onSearchSubmit,
  onFieldsChange,
  onYearsChange,
  onPageChange,
  onReset,
  onEmptyReset,
}: SearchDemoViewProps) {
  const inputId = useId();
  const fieldLabelId = useId();
  const yearLabelId = useId();

  return (
    <div className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <search aria-label="業務データの検索と絞り込み">
        <form
          onSubmit={(event) => {
            if (isFallback) {
              event.preventDefault();
              return;
            }
            onSearchSubmit?.(event);
          }}
        >
          <label
            htmlFor={inputId}
            className="block font-semibold text-foreground text-sm"
          >
            フリーワード検索
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={draftQuery}
              disabled={isFallback}
              placeholder="例: 設計 / 点検 / 見本A地区"
              onChange={(event) => onDraftQueryChange?.(event.target.value)}
              className="min-h-11 w-full min-w-0 flex-1 rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
            />
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button type="submit" disabled={isFallback}>
                <Search className="size-4" aria-hidden="true" />
                検索
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isFallback}
                onClick={() => onReset?.()}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                条件をリセット
              </Button>
            </div>
          </div>

          <p className="mt-4 text-muted-foreground text-xs">
            分野・年度は複数選択できます。未選択の項目はすべて表示されます。
          </p>

          <div className="mt-3 flex flex-col gap-2">
            <span
              id={fieldLabelId}
              className="font-semibold text-muted-foreground text-xs"
            >
              分野
            </span>
            <ToggleGroup
              multiple
              aria-labelledby={fieldLabelId}
              disabled={isFallback}
              value={fields}
              onValueChange={(next) => onFieldsChange?.(next)}
            >
              {searchDemoFields.map((field) => (
                <ToggleGroupItem key={field} value={field}>
                  {SEARCH_DEMO_FIELD_LABELS[field]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="mt-3 flex flex-col gap-2">
            <span
              id={yearLabelId}
              className="font-semibold text-muted-foreground text-xs"
            >
              年度
            </span>
            <ToggleGroup
              multiple
              aria-labelledby={yearLabelId}
              disabled={isFallback}
              value={years}
              onValueChange={(next) => onYearsChange?.(next)}
            >
              {searchDemoYears.map((year) => (
                <ToggleGroupItem key={year} value={year}>
                  {SEARCH_DEMO_YEAR_LABELS[year]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </form>
      </search>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p
          role={isFallback ? undefined : "status"}
          aria-live={isFallback ? undefined : "polite"}
          className="text-muted-foreground text-sm"
        >
          {formatSearchDemoStatus(result)}
        </p>
        {result.totalMatched > 0 && (
          <p className="text-muted-foreground text-xs sm:hidden">
            表は左右にスクロールできます。
          </p>
        )}
      </div>

      {result.totalMatched === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed bg-background px-4 py-8 text-center">
          <p className="text-muted-foreground text-sm">
            該当する業務データはありません。条件を変更するか、リセットしてお試しください。
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={isFallback}
            onClick={() => onEmptyReset?.()}
            className="mt-4"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            条件をリセット
          </Button>
        </div>
      ) : (
        <section
          aria-label="検索結果一覧表（左右にスクロールできます）"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: 狭幅時にキーボードで表枠内を横スクロールできるようにする
          tabIndex={0}
          className="relative mt-3 max-w-full overflow-x-auto rounded-lg border bg-background"
        >
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <caption className="sr-only">
              架空のインフラ業務データの検索結果一覧
            </caption>
            <thead>
              <tr className="border-b bg-muted text-foreground">
                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 font-bold"
                >
                  業務名
                </th>
                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 font-bold"
                >
                  年度
                </th>
                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 font-bold"
                >
                  分野
                </th>
                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 font-bold"
                >
                  地域
                </th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((item) => (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {item.name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-muted-foreground text-xs sm:text-sm">
                    {SEARCH_DEMO_YEAR_LABELS[item.year]}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {SEARCH_DEMO_FIELD_LABELS[item.field]}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {item.area}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {result.totalPages > 1 && (
        <nav
          aria-label="検索結果のページ送り"
          className="mt-5 flex flex-wrap items-center justify-center gap-2"
        >
          <Button
            type="button"
            variant="outline"
            focusableWhenDisabled={!isFallback}
            disabled={isFallback || !result.hasPrev}
            onClick={() => onPageChange?.(result.currentPage - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            前へ
          </Button>
          <ul className="flex flex-wrap items-center gap-1.5">
            {Array.from(
              { length: result.totalPages },
              (_, index) => index + 1,
            ).map((pageNumber) => {
              const isCurrent = pageNumber === result.currentPage;
              return (
                <li key={pageNumber}>
                  <Button
                    type="button"
                    variant={isCurrent ? "default" : "outline"}
                    size="icon"
                    disabled={isFallback}
                    aria-current={isCurrent ? "page" : undefined}
                    aria-label={`${pageNumber}ページ目`}
                    onClick={() => onPageChange?.(pageNumber)}
                  >
                    {pageNumber}
                  </Button>
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            focusableWhenDisabled={!isFallback}
            disabled={isFallback || !result.hasNext}
            onClick={() => onPageChange?.(result.currentPage + 1)}
          >
            次へ
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}
