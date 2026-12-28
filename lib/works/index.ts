import "server-only";
import { cache } from "react";
import sampleWorks from "@/sample-data/works.json";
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

/** 検証済みの実績一覧を取得する（同一描画内では結果を共有する） */
export const getWorks = cache(async (): Promise<Work[]> => {
  return parseWorks(sampleWorks);
});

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
