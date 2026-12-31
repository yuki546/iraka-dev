import { type NextRequest, NextResponse } from "next/server";
import {
  extractSitesKeyFromPathname,
  isValidSitesPageKey,
  SITES_NOT_FOUND_REWRITE_PATH,
} from "@/lib/sites/access";

const SITES_SECURITY_HEADERS = [
  ["Referrer-Policy", "no-referrer"],
  ["X-Robots-Tag", "noindex, nofollow"],
  ["Cache-Control", "private, no-cache, no-store, max-age=0, must-revalidate"],
] as const;

function withSitesSecurityHeaders(response: NextResponse): NextResponse {
  for (const [key, value] of SITES_SECURITY_HEADERS) {
    response.headers.set(key, value);
  }
  return response;
}

/**
 * 限定公開ページ（/sites/[key]）へのリクエストをページシェルの配信前に定数時間検証する。
 * - Next.js の Cache Components 下ではページ内のリクエスト時 notFound() がストリーミング開始後（HTTP 200）に
 *   なるため、未設定・形式違反・不一致時は Proxy 層で未定義パスへ rewrite して確実に HTTP 404 を返す。
 * - rewrite 後の 404 応答でも入力されたパスが Referer 等へ漏れないよう、抑止ヘッダーを直接付与する。
 */
export function proxy(request: NextRequest) {
  const key = extractSitesKeyFromPathname(request.nextUrl.pathname);
  if (isValidSitesPageKey(key, process.env.SITES_PAGE_KEY)) {
    return withSitesSecurityHeaders(NextResponse.next());
  }

  const notFoundUrl = request.nextUrl.clone();
  notFoundUrl.pathname = SITES_NOT_FOUND_REWRITE_PATH;
  notFoundUrl.search = "";
  return withSitesSecurityHeaders(NextResponse.rewrite(notFoundUrl));
}

export const config = {
  matcher: ["/sites", "/sites/:path*"],
};
