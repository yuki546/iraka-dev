import { isValidUrlSafeSecret } from "@/lib/secrets";

const SITES_ROUTE_PATTERN = /^\/sites\/([^/]+)$/;

/**
 * 限定公開ページ（/sites/[key]）のキーを定数時間で検証する。
 * 環境変数が未設定・形式違反・不一致の場合はすべて false を返す（フェイルクローズ）。
 */
export function isValidSitesPageKey(
  receivedKey: string | null | undefined,
  expectedKey: string | undefined,
): boolean {
  return isValidUrlSafeSecret(receivedKey, expectedKey);
}

/**
 * リクエストの pathname から /sites/[key] の単一セグメント key を取り出す。
 * `/sites`・`/sites/`・`/sites/a/b` などの階層不一致や `%` エンコード混入は undefined を返す。
 */
export function extractSitesKeyFromPathname(
  pathname: string,
): string | undefined {
  const match = SITES_ROUTE_PATTERN.exec(pathname);
  const segment = match?.[1];
  if (!segment || segment.includes("%")) {
    return undefined;
  }
  return segment;
}
