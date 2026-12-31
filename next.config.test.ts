import { describe, expect, it } from "vitest";
import { SITES_NOT_FOUND_REWRITE_PATH } from "@/lib/sites/access";
import nextConfig from "@/next.config";

describe("nextConfig", () => {
  it("Cache Components と Partial Prefetching が有効で X-Powered-By ヘッダーが無効化されている", () => {
    expect(nextConfig.cacheComponents).toBe(true);
    expect(nextConfig.partialPrefetching).toBe(true);
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("全ルート向けの基本セキュリティヘッダーが設定されている", async () => {
    expect(nextConfig.headers).toBeTypeOf("function");
    const headerRules = await nextConfig.headers?.();
    expect(headerRules).toBeDefined();

    const globalRule = headerRules?.find((rule) => rule.source === "/:path*");
    expect(globalRule).toBeDefined();
    expect(globalRule?.headers).toEqual(
      expect.arrayContaining([
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ]),
    );
  });

  it("限定公開ページと下書き API の抑止ヘッダーが /:path* より後に定義され Referrer-Policy 等を上書きする", async () => {
    const headerRules = (await nextConfig.headers?.()) ?? [];
    const globalIndex = headerRules.findIndex(
      (rule) => rule.source === "/:path*",
    );
    expect(globalIndex).toBeGreaterThanOrEqual(0);

    for (const restrictedSource of [
      "/sites/:path*",
      SITES_NOT_FOUND_REWRITE_PATH,
      "/api/draft/:path*",
    ]) {
      const ruleIndex = headerRules.findIndex(
        (rule) => rule.source === restrictedSource,
      );
      expect(ruleIndex).toBeGreaterThan(globalIndex);
      expect(headerRules[ruleIndex]?.headers).toEqual([
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        {
          key: "Cache-Control",
          value: "private, no-cache, no-store, max-age=0, must-revalidate",
        },
      ]);
    }
  });

  it("開発サーバーのアクセスログ除外対象に下書き API と限定公開ページが設定されている", () => {
    const ignorePatterns =
      nextConfig.logging &&
      typeof nextConfig.logging === "object" &&
      nextConfig.logging.incomingRequests &&
      typeof nextConfig.logging.incomingRequests === "object"
        ? nextConfig.logging.incomingRequests.ignore
        : undefined;

    expect(ignorePatterns).toBeDefined();
    const matchesIgnored = (url: string) =>
      (ignorePatterns ?? []).some((pattern) => pattern.test(url));

    expect(matchesIgnored("/api/draft?secret=xxx&id=a")).toBe(true);
    expect(matchesIgnored("/api/draft/exit")).toBe(true);
    expect(matchesIgnored("/sites/secret-key")).toBe(true);
    expect(matchesIgnored(SITES_NOT_FOUND_REWRITE_PATH)).toBe(true);
    expect(matchesIgnored("/works/sample-company-a")).toBe(false);
  });

  it("旧サイトの URL 2 件から恒久リダイレクト（308）が設定されている", async () => {
    expect(nextConfig.redirects).toBeTypeOf("function");
    const redirectRules = await nextConfig.redirects?.();
    expect(redirectRules).toEqual([
      {
        source: "/works/cjp6xrngho9c",
        destination: "/works/this-site",
        permanent: true,
      },
      {
        source: "/works/nx3hmpg1-4",
        destination: "/works/cesium-map-viewer",
        permanent: true,
      },
    ]);
  });
});
