import {
  createClient,
  MicroCMSContentId,
  MicroCMSDate,
  MicroCMSImage,
  MicroCMSQueries,
} from "microcms-js-sdk";

if (!process.env.MICROCMS_SERVICE_DOMAIN) {
  throw new Error("MICROCMS_SERVICE_DOMAIN is required");
}

if (!process.env.MICROCMS_API_KEY) {
  throw new Error("MICROCMS_API_KEY is required");
}

export const client = createClient({
  serviceDomain: process.env.MICROCMS_SERVICE_DOMAIN,
  apiKey: process.env.MICROCMS_API_KEY,
});

// カテゴリ
export type Category = {
  name: string;
} & MicroCMSContentId &
  MicroCMSDate;

// リンク（repeaterフィールド）
export type Link = {
  fieldID: string;
  name: string;
  url: string;
};

// Workの本体フィールド
export type Work = {
  title: string;
  eyecatch: MicroCMSImage;
  category?: Category[];
  tech_stack?: string[];
  links?: Link[];
  overview: string;
  content: string;
};

// APIレスポンスにはid・日付が自動付与される
export type WorkArticle = Work & MicroCMSContentId & MicroCMSDate;

// Works一覧を取得（エラーは握りつぶさず、呼び出し側 or error.tsx に任せる）
export const getWorkList = async (queries?: MicroCMSQueries) => {
  return client.getList<Work>({
    endpoint: "work",
    queries,
  });
};

// Works詳細を取得（エラーは握りつぶさず、呼び出し側で判定する）
export const getWorkDetail = async (
  contentId: string,
  queries?: MicroCMSQueries,
) => {
  return client.getListDetail<Work>({
    endpoint: "work",
    contentId,
    queries,
  });
};

// microCMS SDK は status プロパティを持たず、404 を message 文字列に埋め込む。
// （例: "fetch API response status: 404"）
// SDK 内部仕様への依存をこの関数1つに閉じ込めておく。
export const isMicroCMSNotFound = (e: unknown): boolean =>
  e instanceof Error && e.message.includes("fetch API response status: 404");
