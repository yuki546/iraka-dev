export interface LegacyWorkRedirect {
  readonly sourceId: string;
  readonly destinationId: string;
}

/** 旧サイトから新サイトへ恒久転送（308）する実績 URL の対応一覧 */
export const LEGACY_WORK_REDIRECTS: readonly LegacyWorkRedirect[] = [
  { sourceId: "cjp6xrngho9c", destinationId: "this-site" },
  { sourceId: "nx3hmpg1-4", destinationId: "cesium-map-viewer" },
] as const;

const LEGACY_SOURCE_IDS_LOWER = new Set(
  LEGACY_WORK_REDIRECTS.map(({ sourceId }) => sourceId.toLowerCase()),
);

/** Next.js の redirects（大文字小文字を区別しない）と衝突する旧転送元 ID か判定する */
export function isLegacyWorkRedirectId(id: string): boolean {
  return LEGACY_SOURCE_IDS_LOWER.has(id.toLowerCase());
}
