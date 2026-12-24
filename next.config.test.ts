import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";

describe("nextConfig", () => {
  it("Cache Components が有効で X-Powered-By ヘッダーが無効化されている", () => {
    expect(nextConfig.cacheComponents).toBe(true);
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
