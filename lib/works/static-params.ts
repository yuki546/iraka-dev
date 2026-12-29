import { hasWorkDetail } from "./detail";
import type { Work } from "./schema";

/**
 * Cache Components 下では generateStaticParams() が空配列を返すとビルドが失敗するため、
 * 詳細対象が 0 件のときだけ返す仮の id。詳細ページ側で必ず notFound() にする。
 */
export const PLACEHOLDER_WORK_ID = "__placeholder__";

/** 詳細ページ（headline あり）を静的生成するためのパラメータ一覧を返す */
export function buildWorkStaticParams(
  works: readonly Pick<Work, "id" | "headline">[],
): { id: string }[] {
  const params = works.filter(hasWorkDetail).map(({ id }) => ({ id }));

  return params.length > 0 ? params : [{ id: PLACEHOLDER_WORK_ID }];
}
