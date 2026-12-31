/** 実績の種別。一覧の絞り込みにも使用する */
export const workKinds = [
  "コーポレート",
  "サービス",
  "イベント",
  "個人開発",
] as const;
export type WorkKind = (typeof workKinds)[number];

/** トップページの「実装の事例」に表示する図の種類 */
export const workCovers = ["検索と表", "サイトとコード"] as const;
export type WorkCoverName = (typeof workCovers)[number];

/** 本文ブロック内に埋め込むデモの種類 */
export const workDemos = ["検索デモ"] as const;
export type WorkDemoName = (typeof workDemos)[number];
