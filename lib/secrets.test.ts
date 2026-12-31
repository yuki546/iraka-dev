import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  isConfiguredUrlSafeSecret,
  isSameSecret,
  isValidMicroCmsSignature,
  isValidUrlSafeSecret,
  normalizeUrlSafeSecret,
} from "./secrets";

const encoder = new TextEncoder();

describe("isSameSecret", () => {
  it("完全一致のときだけ true を返す", () => {
    expect(isSameSecret("dummy-secret", "dummy-secret")).toBe(true);
    expect(isSameSecret("dummy-secrex", "dummy-secret")).toBe(false);
    expect(isSameSecret("short", "dummy-secret")).toBe(false);
    expect(isSameSecret("", "dummy-secret")).toBe(false);
  });

  it("期待値が未設定または空文字のときは常に false を返す", () => {
    expect(isSameSecret("", undefined)).toBe(false);
    expect(isSameSecret("", "")).toBe(false);
    expect(isSameSecret("undefined", undefined)).toBe(false);
  });
});

describe("normalizeUrlSafeSecret / isConfiguredUrlSafeSecret / isValidUrlSafeSecret", () => {
  const validSecret = "dummy_url-safe_secret_token_0123456789";

  it("前後の空白・改行を除いて 16〜256 文字の半角英数字・ハイフン・アンダースコアのみ有効とみなす", () => {
    expect(normalizeUrlSafeSecret(` ${validSecret}\n`)).toBe(validSecret);
    expect(isConfiguredUrlSafeSecret(validSecret)).toBe(true);
    expect(normalizeUrlSafeSecret("a".repeat(16))).toBe("a".repeat(16));
    expect(normalizeUrlSafeSecret("a".repeat(256))).toBe("a".repeat(256));
  });

  it("未設定・空白のみ・15 文字以下・257 文字以上・記号や日本語混入は無効として拒否する", () => {
    for (const invalid of [
      undefined,
      "",
      "   ",
      "short-secret-15",
      "a".repeat(257),
      "invalid+base64+plus+token",
      "invalid/slash/in/secret/token",
      "invalid secret with space",
      "日本語を含む合言葉トークン1234567890",
    ]) {
      expect(normalizeUrlSafeSecret(invalid)).toBeUndefined();
      expect(isConfiguredUrlSafeSecret(invalid)).toBe(false);
      expect(isValidUrlSafeSecret(invalid ?? "", invalid)).toBe(false);
    }
  });

  it("受信値はトリムせず厳密一致のみ通し、過大入力・欠落・不一致を拒否する", () => {
    expect(isValidUrlSafeSecret(validSecret, ` ${validSecret} `)).toBe(true);
    expect(isValidUrlSafeSecret(` ${validSecret}`, validSecret)).toBe(false);
    expect(isValidUrlSafeSecret(`${validSecret} `, validSecret)).toBe(false);
    expect(
      isValidUrlSafeSecret(
        "wrong_url-safe_secret_token_0123456789",
        validSecret,
      ),
    ).toBe(false);
    expect(isValidUrlSafeSecret(null, validSecret)).toBe(false);
    expect(isValidUrlSafeSecret(undefined, validSecret)).toBe(false);
    expect(isValidUrlSafeSecret("", validSecret)).toBe(false);
    expect(isValidUrlSafeSecret("a".repeat(513), validSecret)).toBe(false);
  });
});

describe("isValidMicroCmsSignature", () => {
  // openssl dgst -sha256 -hmac test-secret の既知ベクトル
  const rawBody = encoder.encode('{"api":"works"}');
  const validSignature =
    "0482bcec8fb63e79f9b29ea494c7a2efecbe244bbb1a0e5ce361cdc73a0334c3";

  it("生バイトに対する正当な HMAC-SHA256 署名のみ通す", () => {
    expect(
      isValidMicroCmsSignature(rawBody, validSignature, "test-secret"),
    ).toBe(true);
    expect(isValidMicroCmsSignature(rawBody, "", "test-secret")).toBe(false);
    expect(isValidMicroCmsSignature(rawBody, null, "test-secret")).toBe(false);
    expect(isValidMicroCmsSignature(rawBody, undefined, "test-secret")).toBe(
      false,
    );
  });

  it("マルチバイト UTF-8 を含む生バイト列でも 1 バイト改ざんを検知する", () => {
    const utf8Body = encoder.encode('{"api":"works","label":"架空の見本"}');
    const signature = createHmac("sha256", "test-secret")
      .update(utf8Body)
      .digest("hex");
    expect(isValidMicroCmsSignature(utf8Body, signature, "test-secret")).toBe(
      true,
    );

    const mutated = new Uint8Array(utf8Body);
    mutated[mutated.length - 1] ^= 0x01;
    expect(isValidMicroCmsSignature(mutated, signature, "test-secret")).toBe(
      false,
    );
  });

  it("本文・シークレット不一致またはシークレット未設定はすべて拒否する", () => {
    expect(
      isValidMicroCmsSignature(
        encoder.encode('{"api":"other"}'),
        validSignature,
        "test-secret",
      ),
    ).toBe(false);
    expect(
      isValidMicroCmsSignature(rawBody, validSignature, "other-secret"),
    ).toBe(false);
    expect(isValidMicroCmsSignature(rawBody, validSignature, undefined)).toBe(
      false,
    );
    expect(isValidMicroCmsSignature(rawBody, validSignature, "")).toBe(false);
  });
});
