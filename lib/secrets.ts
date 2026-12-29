import { createHash, createHmac, timingSafeEqual } from "node:crypto";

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
