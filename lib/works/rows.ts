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
    hasPage: work.headline !== undefined,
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
