/**
 * 見本データモードの下書きプレビュー検証専用に用意する架空の未公開実績データ。
 * 公開一覧（sample-data/works.json）や generateStaticParams() には含めず、
 * draftKey 指定時の単体下書き取得経路からのみ返すことで、新規未公開 ID のプレビューとキャッシュ隔離を検証する。
 */
export const SAMPLE_UNPUBLISHED_DRAFT_ID = "sample-unpublished-draft";

export const SAMPLE_UNPUBLISHED_DRAFT_HEADLINE =
  "架空の未公開下書き見本：新規IDのプレビュー確認例";

export const SAMPLE_UNPUBLISHED_DRAFT_RAW = {
  id: SAMPLE_UNPUBLISHED_DRAFT_ID,
  name: "見本の未公開案件X",
  kind: ["個人開発"],
  note: "公開一覧に含まれない架空の下書き検証用サンプル",
  cover: [],
  headline: SAMPLE_UNPUBLISHED_DRAFT_HEADLINE,
  summary:
    "公開一覧に含まれない新規IDの下書きプレビューを検証するための架空見本データです。",
  lead: "この項目は下書き取得経路のみから返される架空の見本データです。実在の案件とは一切関係ありません。",
  facts: [
    {
      fieldId: "fact",
      label: "種別",
      value: "架空の未公開下書きデータ（見本表記）",
    },
  ],
  links: [
    {
      fieldId: "link",
      label: "見本外部ページ",
      url: "https://example.com/sample-unpublished-draft",
    },
  ],
  body: [
    {
      fieldId: "text",
      heading: "見本セクション：未公開下書きの確認",
      body: "<p>事前生成されていない新規IDでも下書きプレビューが表示できることを確認する架空テキストです。</p>",
    },
  ],
} as const;
