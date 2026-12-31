import { describe, expect, it, vi } from "vitest";
import {
  ContentSourceConfigError,
  fetchAllContentsSafely,
  fetchDetailSafely,
  type MicroCmsDetailClient,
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
  it("100 件以下（0 件・通常・ちょうど 100 件）は getList 1 回だけで全件取得し同一応答の totalCount と照合する", async () => {
    const hundredItems = Array.from({ length: 100 }, (_, i) => ({
      id: `item-${i}`,
    }));

    for (const contents of [[], [{ id: "sample-a" }], hundredItems]) {
      const getList = vi
        .fn()
        .mockResolvedValue({ contents, totalCount: contents.length });
      const client: MicroCmsListClient = { getList };

      const result = await fetchAllContentsSafely(client, "works", 10_000);
      expect(result).toEqual(contents);
      expect(getList).toHaveBeenCalledTimes(1);
      expect(getList).toHaveBeenCalledWith({
        endpoint: "works",
        queries: { limit: 100, offset: 0 },
        customRequestInit: expect.objectContaining({
          cache: "no-store",
          signal: expect.any(AbortSignal),
        }),
      });
    }
  });

  it("100 件超のときは同じ AbortSignal と cache: no-store を共有して続きのページを取得する", async () => {
    const firstPage = Array.from({ length: 100 }, (_, i) => ({
      id: `item-${i}`,
    }));
    const secondPage = Array.from({ length: 25 }, (_, i) => ({
      id: `item-${100 + i}`,
    }));

    const getList = vi
      .fn()
      .mockResolvedValueOnce({ contents: firstPage, totalCount: 125 })
      .mockResolvedValueOnce({ contents: secondPage, totalCount: 125 });
    const client: MicroCmsListClient = { getList };

    const result = await fetchAllContentsSafely(client, "works", 10_000);
    expect(result).toHaveLength(125);
    expect(result[0]).toEqual({ id: "item-0" });
    expect(result[124]).toEqual({ id: "item-124" });
    expect(getList).toHaveBeenCalledTimes(2);
    expect(getList.mock.calls[0]?.[0]?.queries).toEqual({
      limit: 100,
      offset: 0,
    });
    expect(getList.mock.calls[1]?.[0]?.queries).toEqual({
      limit: 100,
      offset: 100,
    });

    const firstInit = getList.mock.calls[0]?.[0]?.customRequestInit;
    const secondInit = getList.mock.calls[1]?.[0]?.customRequestInit;
    expect(firstInit?.cache).toBe("no-store");
    expect(firstInit?.signal).toBeInstanceOf(AbortSignal);
    expect(secondInit?.signal).toBe(firstInit?.signal);
  });

  it("応答形式が不正（{}・null・配列欠落・totalCount 不正）なときは形式不正エラーを投げる", async () => {
    const malformedResponses: unknown[] = [
      {},
      null,
      [],
      { contents: [], totalCount: "0" },
      { contents: [], totalCount: -1 },
      { contents: "not-array", totalCount: 0 },
      { totalCount: 0 },
    ];

    for (const response of malformedResponses) {
      const client: MicroCmsListClient = {
        getList: vi.fn().mockResolvedValue(response),
      };

      await expect(
        fetchAllContentsSafely(client, "works", 10_000),
      ).rejects.toThrowError(
        new SafeFetchError("microCMS API の応答形式が不正です"),
      );
    }
  });

  it("部分欠損（足りないまま 0 件応答・totalCount 超過・ページ間 totalCount 変化）は件数不一致エラーで区別して失敗させる", async () => {
    const cases: Array<() => MicroCmsListClient> = [
      // totalCount: 2 なのに 1 件しか返らず、次ページで 0 件
      () => ({
        getList: vi
          .fn()
          .mockResolvedValueOnce({ contents: [{ id: "a" }], totalCount: 2 })
          .mockResolvedValueOnce({ contents: [], totalCount: 2 }),
      }),
      // totalCount: 1 なのに最初から 0 件
      () => ({
        getList: vi.fn().mockResolvedValue({ contents: [], totalCount: 1 }),
      }),
      // totalCount: 0 なのに 1 件返る
      () => ({
        getList: vi
          .fn()
          .mockResolvedValue({ contents: [{ id: "a" }], totalCount: 0 }),
      }),
      // ページ間で totalCount が変わった
      () => ({
        getList: vi
          .fn()
          .mockResolvedValueOnce({
            contents: Array.from({ length: 100 }, (_, i) => ({
              id: `item-${i}`,
            })),
            totalCount: 105,
          })
          .mockResolvedValueOnce({
            contents: Array.from({ length: 5 }, (_, i) => ({
              id: `item-${100 + i}`,
            })),
            totalCount: 106,
          }),
      }),
    ];

    for (const createClientMock of cases) {
      await expect(
        fetchAllContentsSafely(createClientMock(), "works", 10_000),
      ).rejects.toThrowError(
        new SafeFetchError("取得件数が totalCount と一致しません"),
      );
    }
  });

  it("SDK が秘密情報を含む例外を投げても（1 ページ目・2 ページ目とも）cause や秘密情報を含まない SafeFetchError に変換する", async () => {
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
        getList: vi.fn().mockRejectedValue(sdkError),
      },
      {
        getList: vi
          .fn()
          .mockResolvedValueOnce({
            contents: Array.from({ length: 100 }, (_, i) => ({
              id: `item-${i}`,
            })),
            totalCount: 120,
          })
          .mockRejectedValueOnce(sdkError),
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

describe("fetchDetailSafely", () => {
  it("draftKey 指定時はトリムした queries.draftKey と cache: no-store・AbortSignal を渡し、空文字時は queries を省略する", async () => {
    const getListDetail = vi
      .fn()
      .mockResolvedValue({ id: "sample-company-a", name: "見本の会社A" });
    const client: MicroCmsDetailClient = { getListDetail };

    const withKey = await fetchDetailSafely(client, {
      endpoint: "works",
      contentId: "sample-company-a",
      draftKey: "  draft-key-01  ",
      timeoutMs: 10_000,
    });
    expect(withKey).toEqual({
      ok: true,
      content: { id: "sample-company-a", name: "見本の会社A" },
    });
    expect(getListDetail).toHaveBeenLastCalledWith({
      endpoint: "works",
      contentId: "sample-company-a",
      queries: { draftKey: "draft-key-01" },
      customRequestInit: expect.objectContaining({
        cache: "no-store",
        signal: expect.any(AbortSignal),
      }),
    });

    await fetchDetailSafely(client, {
      endpoint: "works",
      contentId: "sample-company-a",
      draftKey: "   ",
      timeoutMs: 10_000,
    });
    expect(getListDetail).toHaveBeenLastCalledWith({
      endpoint: "works",
      contentId: "sample-company-a",
      customRequestInit: expect.objectContaining({
        cache: "no-store",
        signal: expect.any(AbortSignal),
      }),
    });
  });

  it("上流の 404 は { ok: false, reason: 'not_found' } で返し、5xx やタイムアウトは秘密情報を含まない SafeFetchError に変換する", async () => {
    const notFoundError = Object.assign(
      new Error("404: https://secret-sub.microcms.io?draftKey=secret-dk"),
      { status: 404 },
    );
    const notFoundClient: MicroCmsDetailClient = {
      getListDetail: vi.fn().mockRejectedValue(notFoundError),
    };
    await expect(
      fetchDetailSafely(notFoundClient, {
        endpoint: "works",
        contentId: "missing-id",
        draftKey: "secret-dk",
        timeoutMs: 10_000,
      }),
    ).resolves.toEqual({ ok: false, reason: "not_found" });

    const serverError = Object.assign(
      new Error("502: https://secret-sub.microcms.io?draftKey=secret-dk"),
      {
        status: 502,
        url: "https://secret-sub.microcms.io/api/v1/works/id?draftKey=secret-dk",
      },
    );
    const errorClient: MicroCmsDetailClient = {
      getListDetail: vi.fn().mockRejectedValue(serverError),
    };
    let caught: unknown;
    try {
      await fetchDetailSafely(errorClient, {
        endpoint: "works",
        contentId: "sample-company-a",
        draftKey: "secret-dk",
        timeoutMs: 10_000,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SafeFetchError);
    expect((caught as Error).message).toBe(
      "microCMS API がステータス 502 を返しました",
    );
    expect(JSON.stringify(caught)).not.toContain("secret-sub");
    expect(JSON.stringify(caught)).not.toContain("secret-dk");
  });

  it("応答がオブジェクトでない（null・配列等）場合は形式不正エラーを投げる", async () => {
    for (const badResponse of [null, [], "text", 123]) {
      const client: MicroCmsDetailClient = {
        getListDetail: vi.fn().mockResolvedValue(badResponse),
      };
      await expect(
        fetchDetailSafely(client, {
          endpoint: "works",
          contentId: "sample-company-a",
          timeoutMs: 10_000,
        }),
      ).rejects.toThrowError(
        new SafeFetchError("microCMS API の応答形式が不正です"),
      );
    }
  });
});
