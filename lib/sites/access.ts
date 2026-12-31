import { isValidUrlSafeSecret } from "../secrets";

const SITES_ROUTE_PATTERN = /^\/sites\/([^/]+)$/;

/**
 * 限定公開ページの認証失敗時に Proxy が内部 rewrite する未定義パス。
 * next.config.ts の headers() でも同じパスに抑止ヘッダーを適用し、404 応答後の Referer 漏洩を防ぐ。
 */
export const SITES_NOT_FOUND_REWRITE_PATH = "/__sites_not_found__";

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
