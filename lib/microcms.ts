import "server-only";
import { createClient } from "microcms-js-sdk";
import {
  fetchAllContentsSafely,
  resolveMicroCmsCredentials,
} from "@/lib/content-source";

/** 全件取得（複数ページ取得を含む fetch 群）で共有するタイムアウト基準時間 */
const MICROCMS_FETCH_TIMEOUT_MS = 10_000;

/**
 * microCMS の指定エンドポイントから公開済みコンテンツを全件取得する。
 * - 認証情報の検証とクライアント生成は呼び出し時に遅延実行し、見本データ時のビルドに影響させない
 * - ビルド時の fetch キャッシュ持ち越しを防ぐため cache: "no-store" を明示し、全件取得共通の AbortSignal.timeout を渡す
 *   （SDK の 100 件超ページ送り時の待機自体は中断しないが、次の fetch 開始時に期限超過として中断する）
 * - 並び順（orders）は指定せず、microCMS 管理画面の並び順に従う
 */
export async function fetchAllFromMicroCms(
  endpoint: string,
): Promise<unknown[]> {
  const { serviceDomain, apiKey } = resolveMicroCmsCredentials({
    MICROCMS_SERVICE_DOMAIN: process.env.MICROCMS_SERVICE_DOMAIN,
    MICROCMS_API_KEY: process.env.MICROCMS_API_KEY,
  });

  const client = createClient({
    serviceDomain,
    apiKey,
  });

  return fetchAllContentsSafely(client, endpoint, MICROCMS_FETCH_TIMEOUT_MS);
}
