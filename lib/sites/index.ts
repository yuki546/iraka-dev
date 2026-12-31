import "server-only";
import {
  type ContentSource,
  resolveContentSource,
  toSafeFetchError,
} from "@/lib/content-source";
import { fetchAllFromMicroCms } from "@/lib/microcms";
import sampleSites from "@/sample-data/sites.json";
import {
  buildSiteDisplayRows,
  parseSites,
  type SiteDisplayRow,
  type SiteItem,
} from "./schema";

function getConfiguredContentSource(): ContentSource {
  return resolveContentSource({
    CONTENT_SOURCE: process.env.CONTENT_SOURCE,
    VERCEL_ENV: process.env.VERCEL_ENV,
    MICROCMS_WEBHOOK_SECRET: process.env.MICROCMS_WEBHOOK_SECRET,
  });
}

/** キャッシュを経由せず、現在のデータ取得元から未検証の限定公開サイト一覧を取得する */
export async function fetchRawSites(): Promise<unknown> {
  const source = getConfiguredContentSource();
  if (source === "microcms") {
    return fetchAllFromMicroCms("sites");
  }
  return sampleSites;
}

/**
 * 検証済みの限定公開サイト一覧を取得する。
 * 限定公開データは共有キャッシュ（"use cache"）に保存せず、合言葉検証通過後にリクエストごとに取得する。
 */
export async function getSites(): Promise<SiteItem[]> {
  let raw: unknown;
  try {
    raw = await fetchRawSites();
  } catch (error) {
    const safeError = toSafeFetchError(error);
    console.error(
      JSON.stringify({
        level: "error",
        event: "sites_fetch_failed",
        message: safeError.message,
      }),
    );
    throw safeError;
  }

  try {
    return parseSites(raw);
  } catch (error) {
    const safeMessage =
      error instanceof Error
        ? error.message
        : "限定公開サイトデータの検証に失敗しました";
    console.error(
      JSON.stringify({
        level: "error",
        event: "sites_validation_failed",
        message: safeMessage,
      }),
    );
    throw new Error(safeMessage);
  }
}

export { buildSiteDisplayRows, type SiteDisplayRow, type SiteItem };
