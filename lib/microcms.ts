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
  overview: string[];
  content: string;
};

// APIレスポンスにはid・日付が自動付与される
export type WordArticle = Work & MicroCMSContentId & MicroCMSDate;
