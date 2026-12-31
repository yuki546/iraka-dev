import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * URL パスやクエリパラメータでエンコード崩れを起こさず、
 * 十分な推測耐性を持つシークレット・合言葉の許容パターン。
 */
const URL_SAFE_SECRET_PATTERN = /^[A-Za-z0-9_-]{16,256}$/;
const MAX_RECEIVED_SECRET_LENGTH = 512;

function sha256Digest(value: string | Uint8Array): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * 秘密値を定数時間で比較する。
 * 文字列長の差によるタイミング差と timingSafeEqual の長さ不一致例外を防ぐため、
 * 双方を SHA-256 で固定長化してから比較する。
 */
export function isSameSecret(
  received: string,
  expected: string | undefined,
): boolean {
  if (!expected) {
    return false;
  }
  return timingSafeEqual(sha256Digest(received), sha256Digest(expected));
}

/**
 * 環境変数に設定された URL 安全シークレット（プレビュー用シークレット・限定公開ページ合言葉）を
 * トリムして検証する。未設定・空白のみ・文字種違反・長さ不足は undefined を返す。
 */
export function normalizeUrlSafeSecret(
  expected: string | undefined,
): string | undefined {
  const trimmed = expected?.trim() ?? "";
  if (!URL_SAFE_SECRET_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

/** 環境変数に妥当な URL 安全シークレットが設定されているか判定する */
export function isConfiguredUrlSafeSecret(
  expected: string | undefined,
): boolean {
  return normalizeUrlSafeSecret(expected) !== undefined;
}

/**
 * リクエストから受け取ったシークレット・合言葉を、設定済みの URL 安全シークレットと定数時間で照合する。
 * - 設定値が未設定または形式違反の場合は常に false（フェイルクローズ）
 * - 受信値はトリムせず厳密一致のみ許可し、過大な入力は事前拒否する
 */
export function isValidUrlSafeSecret(
  received: string | null | undefined,
  expected: string | undefined,
): boolean {
  const normalizedExpected = normalizeUrlSafeSecret(expected);
  if (
    !normalizedExpected ||
    typeof received !== "string" ||
    received.length === 0 ||
    received.length > MAX_RECEIVED_SECRET_LENGTH
  ) {
    return false;
  }
  return isSameSecret(received, normalizedExpected);
}

/**
 * microCMS Webhook の生バイト列に対する HMAC-SHA256 署名を検証する。
 */
export function isValidMicroCmsSignature(
  rawBody: Uint8Array,
  signature: string | null | undefined,
  secret: string | undefined,
): boolean {
  if (!secret || !signature) {
    return false;
  }
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return isSameSecret(signature, expected);
}
