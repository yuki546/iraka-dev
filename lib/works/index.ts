import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import {
  type ContentSource,
  type FetchDetailResult,
  resolveContentSource,
  toSafeFetchError,
} from "@/lib/content-source";
import { fetchAllFromMicroCms, fetchDetailFromMicroCms } from "@/lib/microcms";
import sampleWorks from "@/sample-data/works.json";
import { WORKS_CACHE_LIFE, WORKS_CACHE_TAG } from "./cache";
import { hasWorkDetail } from "./detail";
import {
  SAMPLE_UNPUBLISHED_DRAFT_ID,
  SAMPLE_UNPUBLISHED_DRAFT_RAW,
} from "./sample-draft";
import {
  type ContentBlock,
  type FeaturedWork,
  findWorkDetail,
  parseWork,
  parseWorks,
  selectFeaturedWorks,
  type Work,
  type WorkDetail,
  type WorkFact,
  type WorkLink,
} from "./schema";

/** 見本データモードで draftKey 指定の下書き取得を行った際に付与する確認用接尾辞 */
export const SAMPLE_DRAFT_HEADLINE_SUFFIX = "（下書きプレビュー見本）";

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
 * キャッシュを経由せず、指定 id の未検証実績データを単体取得する（下書きプレビュー用）。
 * - microcms 時: getListDetail（draftKey 指定時は下書き取得・cache: "no-store"）を実行する
 * - sample 時: 見本データから id 一致項目を返し、draftKey がある場合は下書き経路の識別用接尾辞を見出しに付与する
 */
export async function fetchRawDraftWork(
  id: string,
  draftKey?: string,
): Promise<FetchDetailResult> {
  const source = getConfiguredContentSource();
  if (source === "microcms") {
    return fetchDetailFromMicroCms("works", id, draftKey);
  }

  const hasDraftKey = Boolean(draftKey?.trim());
  if (id === SAMPLE_UNPUBLISHED_DRAFT_ID) {
    return hasDraftKey
      ? { ok: true, content: SAMPLE_UNPUBLISHED_DRAFT_RAW }
      : { ok: false, reason: "not_found" };
  }

  const found = sampleWorks.find((item) => item.id === id);
  if (!found) {
    return { ok: false, reason: "not_found" };
  }

  const hasNonEmptyHeadline =
    typeof found.headline === "string" && found.headline.trim().length > 0;

  if (hasDraftKey && hasNonEmptyHeadline) {
    return {
      ok: true,
      content: {
        ...found,
        headline: `${found.headline}${SAMPLE_DRAFT_HEADLINE_SUFFIX}`,
      },
    };
  }

  return { ok: true, content: found };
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

const loadDraftWorkPagePerRequest = cache(
  async (id: string, draftKey?: string): Promise<WorkDetail | undefined> => {
    let fetched: FetchDetailResult;
    try {
      fetched = await fetchRawDraftWork(id, draftKey);
    } catch (error) {
      const safeError = toSafeFetchError(error);
      console.error(
        JSON.stringify({
          level: "error",
          event: "works_draft_fetch_failed",
          contentId: id,
          message: safeError.message,
        }),
      );
      throw safeError;
    }

    if (!fetched.ok) {
      return undefined;
    }

    let work: Work;
    try {
      work = parseWork(fetched.content);
    } catch (error) {
      const safeMessage =
        error instanceof Error
          ? error.message
          : "実績データの検証に失敗しました";
      console.error(
        JSON.stringify({
          level: "error",
          event: "works_draft_validation_failed",
          contentId: id,
          message: safeMessage,
        }),
      );
      throw new Error(safeMessage);
    }

    if (work.id !== id || !hasWorkDetail(work)) {
      return undefined;
    }

    return work;
  },
);

/**
 * 下書きプレビュー用の実績詳細を共有キャッシュ非経由で取得する。
 * 同一リクエスト内（generateMetadata とページ描画）の重複取得は React.cache で 1 回に束ねる。
 */
export async function getDraftWorkPage(
  id: string,
  draftKey?: string,
): Promise<WorkDetail | undefined> {
  return loadDraftWorkPagePerRequest(id, draftKey?.trim() || undefined);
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
