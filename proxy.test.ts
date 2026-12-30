import {
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SITES_NOT_FOUND_REWRITE_PATH } from "@/lib/sites/access";
import nextConfig from "@/next.config";
import { config, proxy } from "./proxy";

const VALID_KEY = "dummy_sites_page_key_token_0123456789";

function expectSitesSecurityHeaders(response: Response) {
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(response.headers.get("cache-control")).toBe(
    "private, no-cache, no-store, max-age=0, must-revalidate",
  );
}

describe("proxy (/sites/[key] アクセス制御)", () => {
  const originalKey = process.env.SITES_PAGE_KEY;

  beforeEach(() => {
    process.env.SITES_PAGE_KEY = VALID_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.SITES_PAGE_KEY;
    } else {
      process.env.SITES_PAGE_KEY = originalKey;
    }
  });

  it("matcher が /sites 系のみに反応し、一般公開ページや API には反応しない", () => {
    for (const matchedUrl of ["/sites", "/sites/any-key", "/sites/a/b"]) {
      expect(
        unstable_doesMiddlewareMatch({
          config,
          nextConfig,
          url: matchedUrl,
        }),
      ).toBe(true);
    }

    for (const unmatchedUrl of [
      "/",
      "/works",
      "/works/sample-company-a",
      "/about",
      "/api/draft",
      "/sitemap.xml",
      "/robots.txt",
    ]) {
      expect(
        unstable_doesMiddlewareMatch({
          config,
          nextConfig,
          url: unmatchedUrl,
        }),
      ).toBe(false);
    }
  });

  it("有効な SITES_PAGE_KEY と完全一致する場合のみ rewrite せず抑止ヘッダー付きで通過させる", () => {
    const response = proxy(
      new NextRequest(`https://iraka-dev.vercel.app/sites/${VALID_KEY}`),
    );
    expect(isRewrite(response)).toBe(false);
    expectSitesSecurityHeaders(response);
  });

  it("不一致キー・階層不一致・SITES_PAGE_KEY 未設定時はすべて抑止ヘッダー付きで 404 用内部パスへ rewrite する", () => {
    for (const invalidPath of [
      "/sites",
      "/sites/wrong_sites_page_key_token_0123456789",
      `/sites/${VALID_KEY}/extra`,
      "/sites/%64ummy_sites_page_key_token_0123456789",
    ]) {
      const response = proxy(
        new NextRequest(`https://iraka-dev.vercel.app${invalidPath}?foo=bar`),
      );
      expect(isRewrite(response)).toBe(true);
      expect(getRewrittenUrl(response)).toBe(
        `https://iraka-dev.vercel.app${SITES_NOT_FOUND_REWRITE_PATH}`,
      );
      expectSitesSecurityHeaders(response);
    }

    delete process.env.SITES_PAGE_KEY;
    const unsetResponse = proxy(
      new NextRequest(`https://iraka-dev.vercel.app/sites/${VALID_KEY}`),
    );
    expect(isRewrite(unsetResponse)).toBe(true);
    expect(getRewrittenUrl(unsetResponse)).toBe(
      `https://iraka-dev.vercel.app${SITES_NOT_FOUND_REWRITE_PATH}`,
    );
    expectSitesSecurityHeaders(unsetResponse);
  });
});
