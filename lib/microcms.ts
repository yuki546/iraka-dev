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

// Works一覧を取得
export const getWorkList = async (queries?: MicroCMSQueries) => {
  return await client
    .getList<Work>({
      endpoint: "work",
      queries,
    })
    .catch(() => {
      throw new Error("Works詳細の取得に失敗しました");
    });
};

// Works詳細を取得
export const getWorkDetail = async (
  contentId: string,
  queries?: MicroCMSQueries,
) => {
  return await client
    .getListDetail<Work>({
      endpoint: "work",
      contentId,
      queries,
    })
    .catch(() => {
      throw new Error("Works詳細の取得に失敗しました");
    });
};
