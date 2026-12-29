import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  type ContentSource,
  resolveContentSource,
  toSafeFetchError,
} from "@/lib/content-source";
import { fetchAllFromMicroCms } from "@/lib/microcms";
import sampleWorks from "@/sample-data/works.json";
import { WORKS_CACHE_LIFE, WORKS_CACHE_TAG } from "./cache";
import {
  type ContentBlock,
  type FeaturedWork,
  findWorkDetail,
  parseWorks,
  selectFeaturedWorks,
  type Work,
  type WorkDetail,
  type WorkFact,
  type WorkLink,
} from "./schema";

let loggedContentSource: ContentSource | undefined;

function getConfiguredContentSource(): ContentSource {
  const source = resolveContentSource({
    CONTENT_SOURCE: process.env.CONTENT_SOURCE,
    VERCEL_ENV: process.env.VERCEL_ENV,
    MICROCMS_WEBHOOK_SECRET: process.env.MICROCMS_WEBHOOK_SECRET,
  });

  if (loggedContentSource !== source) {
    loggedContentSource = source;
    console.info(`[works] データ取得元: ${source}`);
  }

  return source;
}

/** キャッシュを経由せず、現在のデータ取得元から未検証の実績データ配列を取得する */
export async function fetchRawWorks(): Promise<unknown> {
  const source = getConfiguredContentSource();
  if (source === "microcms") {
    return fetchAllFromMicroCms("works");
  }
  return sampleWorks;
}

/**
 * 検証済みの実績一覧を取得する。
 * Cache Components の "use cache" で共有キャッシュし、Webhook 再検証または時間経過で更新する。
 */
export async function getWorks(): Promise<Work[]> {
  "use cache";
  cacheLife(WORKS_CACHE_LIFE);
  cacheTag(WORKS_CACHE_TAG);

  let raw: unknown;
  try {
    raw = await fetchRawWorks();
  } catch (error) {
    const safeError = toSafeFetchError(error);
    console.error(
      JSON.stringify({
        level: "error",
        event: "works_fetch_failed",
        message: safeError.message,
      }),
    );
    throw safeError;
  }

  try {
    return parseWorks(raw);
  } catch (error) {
    const safeMessage =
      error instanceof Error ? error.message : "実績データの検証に失敗しました";
    console.error(
      JSON.stringify({
        level: "error",
        event: "works_validation_failed",
        message: safeMessage,
      }),
    );
    throw new Error(safeMessage);
  }
}

/** 個別詳細ページの対象となる実績（headline あり）を id で 1 件取得する */
export async function getWorkPage(id: string): Promise<WorkDetail | undefined> {
  const works = await getWorks();
  return findWorkDetail(works, id);
}

/** トップページの「実装の事例」に並べる実績（cover と headline が両方そろった実績）を取得する */
export async function getFeaturedWorks(): Promise<FeaturedWork[]> {
  const works = await getWorks();
  return selectFeaturedWorks(works);
}

export type {
  ContentBlock,
  FeaturedWork,
  Work,
  WorkDetail,
  WorkFact,
  WorkLink,
};
