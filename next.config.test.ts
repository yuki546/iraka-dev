import { describe, expect, it } from "vitest";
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
