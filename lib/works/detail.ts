/**
 * 個別詳細ページを持つ実績（headline が設定されている実績）か判定する型ガード。
 * 外部ライブラリへ依存しない軽量モジュールに分離し、クライアント側バンドルへの検証層混入を防ぐ。
 */
export function hasWorkDetail<T extends { readonly headline?: string }>(
  work: T,
): work is T & { readonly headline: string } {
  return work.headline !== undefined;
}
