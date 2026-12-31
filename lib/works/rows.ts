import { hasWorkDetail } from "./detail";
import type { WorkKind } from "./options";
import type { Work } from "./schema";

export interface WorkRow {
  readonly id: string;
  readonly number: number;
  readonly name: string;
  readonly kind: WorkKind;
  readonly note?: string;
  readonly hasPage: boolean;
}

/** 一覧の 1 行に必要な項目だけを抽出する（詳細ページの本文を一覧の配信データに含めないため） */
export function toWorkRow(work: Work, index: number): WorkRow {
  return {
    id: work.id,
    number: index + 1,
    name: work.name,
    kind: work.kind,
    ...(work.note !== undefined ? { note: work.note } : {}),
    hasPage: hasWorkDetail(work),
  };
}

/** 指定した種別で一覧行を絞り込む（null のときは全件返す） */
export function filterWorksByKind(
  rows: readonly WorkRow[],
  kind: WorkKind | null,
): WorkRow[] {
  return kind ? rows.filter((row) => row.kind === kind) : [...rows];
}

/** 種別ごとの件数を集計する */
export function countWorksByKind(
  rows: readonly WorkRow[],
): Record<WorkKind, number> {
  const counts: Record<WorkKind, number> = {
    コーポレート: 0,
    サービス: 0,
    イベント: 0,
    個人開発: 0,
  };
  for (const row of rows) {
    counts[row.kind] += 1;
  }
  return counts;
}

export interface HomeClientWorksSelection {
  readonly total: number;
  readonly rows: WorkRow[];
}

const HOME_CLIENT_WORKS_LIMIT = 6;

/** トップページの「担当したサイト」用に、元の連番を保持したまま個人開発を除いて先頭 6 件を抽出する */
export function selectHomeClientWorks(
  works: readonly Work[],
): HomeClientWorksSelection {
  const clientRows = works
    .map(toWorkRow)
    .filter((row) => row.kind !== "個人開発");
  return {
    total: clientRows.length,
    rows: clientRows.slice(0, HOME_CLIENT_WORKS_LIMIT),
  };
}

/** トップページの「担当したサイト」の件数案内文を組み立てる（0 件や不正値時は undefined） */
export function formatHomeClientWorksSummary(
  total: number,
  shown: number,
): string | undefined {
  if (
    !Number.isInteger(total) ||
    !Number.isInteger(shown) ||
    total <= 0 ||
    shown <= 0 ||
    shown > total
  ) {
    return undefined;
  }
  if (total > shown) {
    return `掲載している${total}件のうち、${shown}件を紹介します。`;
  }
  return `掲載している${total}件を紹介します。`;
}
