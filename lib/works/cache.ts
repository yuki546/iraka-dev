/** 実績データのキャッシュ無効化に使う共通タグ */
export const WORKS_CACHE_TAG = "works";

/**
 * 実績データのキャッシュ寿命設定。
 * - stale: 5 分（App Shell / Partial Prefetching 前提を満たす）
 * - revalidate: 1 日（期限超過後の次回アクセス時にバックグラウンドで再取得を試みる）
 * - expire: 1 年（低トラフィックページの遅延訪問で時間経過による待機型エラーを防ぐ）
 */
export const WORKS_CACHE_LIFE = {
  stale: 300,
  revalidate: 86_400,
  expire: 31_536_000,
} as const;
