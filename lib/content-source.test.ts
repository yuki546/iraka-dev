import { describe, expect, it, vi } from "vitest";
import {
  ContentSourceConfigError,
  fetchAllContentsSafely,
  type MicroCmsListClient,
  resolveContentSource,
  resolveMicroCmsCredentials,
  SafeFetchError,
  summarizeFetchError,
  toSafeFetchError,
} from "./content-source";

describe("resolveContentSource", () => {
  it("非本番環境では未設定・空文字・sample を見本データとして解決する", () => {
    expect(resolveContentSource({})).toBe("sample");
    expect(resolveContentSource({ CONTENT_SOURCE: "" })).toBe("sample");
    expect(resolveContentSource({ CONTENT_SOURCE: "   " })).toBe("sample");
    expect(resolveContentSource({ CONTENT_SOURCE: "sample" })).toBe("sample");
    expect(
      resolveContentSource({
        CONTENT_SOURCE: " sample ",
        VERCEL_ENV: "preview",
      }),
    ).toBe("sample");
  });

  it("非本番環境でも microcms を明示指定すれば microcms を返す", () => {
    expect(
      resolveContentSource({
        CONTENT_SOURCE: "microcms",
        VERCEL_ENV: "preview",
      }),
    ).toBe("microcms");
    expect(resolveContentSource({ CONTENT_SOURCE: " microcms " })).toBe(
      "microcms",
    );
  });

  it("不正な CONTENT_SOURCE 値は環境を問わずエラーにし、入力値をそのまま出さない", () => {
    for (const invalidValue of ["microCMS", "prod", "secret-typo-value"]) {
      expect(() =>
        resolveContentSource({ CONTENT_SOURCE: invalidValue }),
      ).toThrowError(ContentSourceConfigError);

      try {
        resolveContentSource({ CONTENT_SOURCE: invalidValue });
      } catch (error) {
        expect(error instanceof Error ? error.message : "").not.toContain(
          invalidValue,
        );
      }
    }
  });

  it("VERCEL_ENV=production では CONTENT_SOURCE=microcms と MICROCMS_WEBHOOK_SECRET の両方が必須", () => {
    expect(
      resolveContentSource({
        VERCEL_ENV: "production",
        CONTENT_SOURCE: "microcms",
        MICROCMS_WEBHOOK_SECRET: "dummy-webhook-secret",
      }),
    ).toBe("microcms");

    expect(() =>
      resolveContentSource({
        VERCEL_ENV: "production",
        MICROCMS_WEBHOOK_SECRET: "dummy-webhook-secret",
      }),
    ).toThrowError(ContentSourceConfigError);

    expect(() =>
      resolveContentSource({
        VERCEL_ENV: "production",
        CONTENT_SOURCE: "sample",
        MICROCMS_WEBHOOK_SECRET: "dummy-webhook-secret",
      }),
    ).toThrowError(ContentSourceConfigError);

    expect(() =>
      resolveContentSource({
        VERCEL_ENV: "production",
        CONTENT_SOURCE: "microcms",
      }),
    ).toThrowError(ContentSourceConfigError);

    expect(() =>
      resolveContentSource({
        VERCEL_ENV: "production",
        CONTENT_SOURCE: "microcms",
        MICROCMS_WEBHOOK_SECRET: "   ",
      }),
    ).toThrowError(ContentSourceConfigError);
  });
});

describe("resolveMicroCmsCredentials", () => {
  it("妥当なサブドメインと API キーは前後の空白・改行をトリムして返す", () => {
    expect(
      resolveMicroCmsCredentials({
        MICROCMS_SERVICE_DOMAIN: " dummy-service-01 ",
        MICROCMS_API_KEY: " dummy-api-key\n",
      }),
    ).toEqual({
      serviceDomain: "dummy-service-01",
      apiKey: "dummy-api-key",
    });
  });

  it("未設定または空白のみのときは秘密値を含めずエラーを投げる", () => {
    const dummySecret = "super-secret-api-key-123";
    for (const env of [
      {},
      { MICROCMS_SERVICE_DOMAIN: "dummy-service", MICROCMS_API_KEY: "" },
      { MICROCMS_SERVICE_DOMAIN: "   ", MICROCMS_API_KEY: dummySecret },
    ]) {
      expect(() => resolveMicroCmsCredentials(env)).toThrowError(
        ContentSourceConfigError,
      );
      try {
        resolveMicroCmsCredentials(env);
      } catch (error) {
        expect(error instanceof Error ? error.message : "").not.toContain(
          dummySecret,
        );
      }
    }
  });

  it("サービスドメインがサブドメイン形式でない場合は入力値を含めずエラーを投げる", () => {
    for (const invalidDomain of [
      "https://dummy-service.microcms.io",
      "dummy-service.microcms.io",
      "dummy/path",
      "dummy domain",
    ]) {
      expect(() =>
        resolveMicroCmsCredentials({
          MICROCMS_SERVICE_DOMAIN: invalidDomain,
          MICROCMS_API_KEY: "dummy-api-key",
        }),
      ).toThrowError(ContentSourceConfigError);

      try {
        resolveMicroCmsCredentials({
          MICROCMS_SERVICE_DOMAIN: invalidDomain,
          MICROCMS_API_KEY: "dummy-api-key",
        });
      } catch (error) {
        expect(error instanceof Error ? error.message : "").not.toContain(
          invalidDomain,
        );
      }
    }
  });

  it("トリム後の API キーに内部の改行・制御文字・空白が含まれる場合はキー値を含めず拒否する", () => {
    for (const invalidKey of [
      "dummy-key-part1\ndummy-key-part2",
      "dummy-key-part1\rdummy-key-part2",
      "dummy key with space",
      "dummy-key\u0000null",
    ]) {
      expect(() =>
        resolveMicroCmsCredentials({
          MICROCMS_SERVICE_DOMAIN: "dummy-service",
          MICROCMS_API_KEY: invalidKey,
        }),
      ).toThrowError(ContentSourceConfigError);

      try {
        resolveMicroCmsCredentials({
          MICROCMS_SERVICE_DOMAIN: "dummy-service",
          MICROCMS_API_KEY: invalidKey,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        expect(message).not.toContain("dummy-key");
        expect(message).not.toContain("with space");
      }
    }
  });
});

describe("summarizeFetchError / toSafeFetchError", () => {
  it("設定エラーと SafeFetchError はそのまま維持する", () => {
    const configError = new ContentSourceConfigError(
      "MICROCMS_SERVICE_DOMAIN と MICROCMS_API_KEY を設定してください",
    );
    expect(summarizeFetchError(configError)).toBe(configError.message);
    expect(toSafeFetchError(configError)).toBe(configError);

    const safeError = new SafeFetchError("microCMS API の応答形式が不正です");
    expect(summarizeFetchError(safeError)).toBe(safeError.message);
    expect(toSafeFetchError(safeError)).toBe(safeError);
  });

  it("ステータス付きエラーではドメインや URL・cause を保持せず新しい SafeFetchError を返す", () => {
    const original = Object.assign(
      new Error(
        "fetch API response status: 503 for https://secret-sub.microcms.io key=secret-api-key",
      ),
      {
        status: 503,
        url: "https://secret-sub.microcms.io/api/v1/works",
        originalError: new Error("secret-api-key"),
      },
    );
    const converted = toSafeFetchError(original);
    expect(converted).toBeInstanceOf(SafeFetchError);
    expect(converted.message).toBe(
      "microCMS API がステータス 503 を返しました",
    );
    expect(converted.cause).toBeUndefined();
    expect("url" in converted).toBe(false);
    expect("originalError" in converted).toBe(false);
    expect(JSON.stringify(converted)).not.toContain("secret-sub");
    expect(JSON.stringify(converted)).not.toContain("secret-api-key");
  });

  it("タイムアウトエラー（直接・originalError 経由）を要約し秘密情報を含めない", () => {
    const timeoutError = new DOMException(
      "The operation timed out",
      "TimeoutError",
    );
    const wrapped = Object.assign(
      new Error("Network Error: https://secret-sub.microcms.io"),
      {
        url: "https://secret-sub.microcms.io/api/v1/works",
        originalError: timeoutError,
      },
    );
    expect(summarizeFetchError(timeoutError)).toBe(
      "microCMS API の取得がタイムアウトしました",
    );
    expect(summarizeFetchError(wrapped)).toBe(
      "microCMS API の取得がタイムアウトしました",
    );
  });

  it("その他のエラーは汎用文言にし、生のメッセージや秘密情報を漏らさない", () => {
    const error = new Error(
      "request failed with key=dummy-secret-key host=secret-sub.microcms.io",
    );
    const converted = toSafeFetchError(error);
    expect(converted.message).toBe("microCMS API からの取得に失敗しました");
    expect(converted.cause).toBeUndefined();
    expect(converted.message).not.toContain("dummy-secret-key");
    expect(converted.message).not.toContain("secret-sub");
  });
});

describe("fetchAllContentsSafely", () => {
  it("通常の一覧取得時は同一の AbortSignal と cache: no-store を共有して totalCount 一致を確認する", async () => {
    const getAllContents = vi.fn().mockResolvedValue([{ id: "sample-a" }]);
    const getList = vi.fn().mockResolvedValue({ contents: [], totalCount: 1 });
    const client: MicroCmsListClient = { getAllContents, getList };

    const result = await fetchAllContentsSafely(client, "works", 10_000);
    expect(result).toEqual([{ id: "sample-a" }]);

    const allInit = getAllContents.mock.calls[0]?.[0]?.customRequestInit;
    const listInit = getList.mock.calls[0]?.[0]?.customRequestInit;
    expect(allInit?.cache).toBe("no-store");
    expect(allInit?.signal).toBeInstanceOf(AbortSignal);
    expect(listInit?.cache).toBe("no-store");
    expect(listInit?.signal).toBe(allInit?.signal);
    expect(getList).toHaveBeenCalledWith({
      endpoint: "works",
      queries: { limit: 0 },
      customRequestInit: allInit,
    });
  });

  it("空配列が返ったとき totalCount === 0 を確認できれば正当な 0 件として通す", async () => {
    const client: MicroCmsListClient = {
      getAllContents: vi.fn().mockResolvedValue([]),
      getList: vi.fn().mockResolvedValue({ contents: [], totalCount: 0 }),
    };

    const result = await fetchAllContentsSafely(client, "works", 10_000);
    expect(result).toEqual([]);
  });

  it("totalCount が欠落または取得件数と一致しない（部分欠損含む）場合は SafeFetchError を投げる", async () => {
    const cases: Array<{ contents: unknown[]; meta: unknown }> = [
      { contents: [], meta: {} },
      { contents: [], meta: { totalCount: 3 } },
      { contents: [], meta: { totalCount: "0" } },
      { contents: [], meta: null },
      { contents: [{ id: "sample-a" }], meta: { totalCount: 2 } },
      { contents: [{ id: "sample-a" }], meta: {} },
    ];

    for (const { contents, meta } of cases) {
      const client: MicroCmsListClient = {
        getAllContents: vi.fn().mockResolvedValue(contents),
        getList: vi.fn().mockResolvedValue(meta),
      };

      await expect(
        fetchAllContentsSafely(client, "works", 10_000),
      ).rejects.toThrowError(
        new SafeFetchError("microCMS API の応答形式が不正です"),
      );
    }
  });

  it("getAllContents または件数確認 getList が秘密情報を含む例外を投げても安全な SafeFetchError に変換する", async () => {
    const sdkError = Object.assign(
      new Error(
        'Network Error. Details: Headers.set "secret-key-line1\nsecret-key-line2" on https://secret-sub.microcms.io',
      ),
      {
        url: "https://secret-sub.microcms.io/api/v1/works",
        originalError: new TypeError("secret-key-line2"),
      },
    );

    const clients: MicroCmsListClient[] = [
      {
        getAllContents: vi.fn().mockRejectedValue(sdkError),
        getList: vi.fn(),
      },
      {
        getAllContents: vi.fn().mockResolvedValue([{ id: "sample-a" }]),
        getList: vi.fn().mockRejectedValue(sdkError),
      },
    ];

    for (const client of clients) {
      let caught: unknown;
      try {
        await fetchAllContentsSafely(client, "works", 10_000);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(SafeFetchError);
      const safeError = caught as SafeFetchError;
      expect(safeError.message).toBe("microCMS API からの取得に失敗しました");
      expect(safeError.cause).toBeUndefined();
      expect("url" in safeError).toBe(false);
      expect("originalError" in safeError).toBe(false);
      expect(safeError.message).not.toContain("secret-key");
      expect(safeError.message).not.toContain("secret-sub");
    }
  });
});
