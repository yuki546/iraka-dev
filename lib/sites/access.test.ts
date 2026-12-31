import { describe, expect, it } from "vitest";
import { extractSitesKeyFromPathname, isValidSitesPageKey } from "./access";

describe("extractSitesKeyFromPathname / isValidSitesPageKey", () => {
  const validKey = "dummy_sites_page_key_token_0123456789";

  it("/sites/<単一セグメント> のみ key を抽出し、階層違いや % エンコード混入は除外する", () => {
    expect(extractSitesKeyFromPathname(`/sites/${validKey}`)).toBe(validKey);
    expect(extractSitesKeyFromPathname("/sites")).toBeUndefined();
    expect(extractSitesKeyFromPathname("/sites/")).toBeUndefined();
    expect(
      extractSitesKeyFromPathname(`/sites/${validKey}/extra`),
    ).toBeUndefined();
    expect(
      extractSitesKeyFromPathname("/sites/%64ummy_sites_page_key"),
    ).toBeUndefined();
    expect(
      extractSitesKeyFromPathname("/works/sample-company-a"),
    ).toBeUndefined();
  });

  it("有効な SITES_PAGE_KEY と完全一致するときのみ true を返し、未設定・形式違反・不一致はすべて false にする", () => {
    expect(isValidSitesPageKey(validKey, validKey)).toBe(true);
    expect(isValidSitesPageKey(validKey, ` ${validKey}\n`)).toBe(true);

    expect(
      isValidSitesPageKey("wrong_sites_page_key_token_0123456789", validKey),
    ).toBe(false);
    expect(isValidSitesPageKey(validKey, undefined)).toBe(false);
    expect(isValidSitesPageKey(validKey, "")).toBe(false);
    expect(isValidSitesPageKey(validKey, "   ")).toBe(false);
    expect(isValidSitesPageKey("short-key-12345", "short-key-12345")).toBe(
      false,
    );
  });
});
