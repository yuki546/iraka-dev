import { describe, expect, it, vi } from "vitest";
import { SafeFetchError } from "@/lib/content-source";
import { LEGACY_WORK_REDIRECTS } from "@/lib/works/redirects";
import {
  buildDraftPreviewCookieOptions,
  buildExpiredDraftPreviewCookieOptions,
  DRAFT_EXIT_REDIRECT_PATH,
  handleDraftEnableRequest,
  handleDraftExitRequest,
  isSameOriginPostRequest,
  parseDraftPreviewCookie,
  serializeDraftPreviewCookie,
} from "./draft";

const VALID_PREVIEW_SECRET = "dummy_preview_secret_token_0123456789";

function createValidDraftWorkRaw(overrides: Record<string, unknown> = {}) {
  return {
    id: "sample-company-a",
    name: "見本の会社A",
    kind: ["コーポレート"],
    headline: "架空の見本データA：下書き確認用見出し",
    summary: "架空の概要です。",
    lead: "架空のリード文です。",
    facts: [],
    links: [],
    body: [
      {
        fieldId: "text",
        heading: "見本セクション",
        body: "<p>架空の下書き本文です。</p>",
      },
    ],
    ...overrides,
  };
}

describe("serializeDraftPreviewCookie / parseDraftPreviewCookie / CookieOptions", () => {
  it("id と任意の draftKey を直列化・復元でき、不正 JSON や改ざん id は undefined にする", () => {
    const withKey = serializeDraftPreviewCookie({
      id: "sample-company-a",
      draftKey: "draft_key_01",
    });
    expect(parseDraftPreviewCookie(withKey)).toEqual({
      id: "sample-company-a",
      draftKey: "draft_key_01",
    });

    const withoutKey = serializeDraftPreviewCookie({ id: "sample-company-a" });
    expect(parseDraftPreviewCookie(withoutKey)).toEqual({
      id: "sample-company-a",
    });

    for (const invalid of [
      undefined,
      "",
      "{broken-json",
      JSON.stringify({ id: "../evil" }),
      JSON.stringify({
        id: LEGACY_WORK_REDIRECTS[0]?.sourceId ?? "cjp6xrngho9c",
      }), // 旧 URL 転送予約 id
      JSON.stringify({ id: "sample-company-a", draftKey: "bad space" }),
      "a".repeat(1025),
    ]) {
      expect(parseDraftPreviewCookie(invalid)).toBeUndefined();
    }
  });

  it("セッション Cookie 属性（maxAge なし・path=/・httpOnly・sameSite=lax）と失効属性を返す", () => {
    expect(buildDraftPreviewCookieOptions(true)).toEqual({
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: true,
    });
    expect(buildExpiredDraftPreviewCookieOptions(false)).toEqual({
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      expires: new Date(0),
    });
  });
});

describe("handleDraftEnableRequest", () => {
  it("シークレット未設定または形式違反のときは 503 で拒否し、Draft Mode を有効化しない", async () => {
    for (const badSecret of [
      undefined,
      "",
      "   ",
      "too-short",
      "bad+plus+secret+12345",
    ]) {
      const enableDraftMode = vi.fn();
      const setPreviewCookie = vi.fn();
      const fetchRawDraftWork = vi.fn();
      const logError = vi.fn();

      const result = await handleDraftEnableRequest(
        {
          secret: badSecret ?? "",
          id: "sample-company-a",
          draftKey: "draft-key-01",
          configuredSecret: badSecret,
        },
        {
          fetchRawDraftWork,
          enableDraftMode,
          setPreviewCookie,
          logError,
        },
      );

      expect(result).toEqual({
        ok: false,
        status: 503,
        error: "draft_not_configured",
        message: "プレビューの設定が未完了です",
      });
      expect(fetchRawDraftWork).not.toHaveBeenCalled();
      expect(enableDraftMode).not.toHaveBeenCalled();
      expect(setPreviewCookie).not.toHaveBeenCalled();
      expect(logError).toHaveBeenCalledTimes(1);
    }
  });

  it("シークレット不一致時は 401 で拒否し、外部取得を実行しない", async () => {
    const fetchRawDraftWork = vi.fn();
    const enableDraftMode = vi.fn();
    const setPreviewCookie = vi.fn();

    const result = await handleDraftEnableRequest(
      {
        secret: "wrong_preview_secret_token_0123456789",
        id: "sample-company-a",
        draftKey: "draft-key-01",
        configuredSecret: VALID_PREVIEW_SECRET,
      },
      { fetchRawDraftWork, enableDraftMode, setPreviewCookie },
    );

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: "invalid_secret",
      message: "認証に失敗しました",
    });
    expect(fetchRawDraftWork).not.toHaveBeenCalled();
    expect(enableDraftMode).not.toHaveBeenCalled();
  });

  it("不正な id（空・スラッシュ・予約 id・オープンリダイレクト文字列）や不正 draftKey は 400 で拒否する", async () => {
    const invalidInputs = [
      { id: null, draftKey: "dk" },
      { id: "", draftKey: "dk" },
      { id: "//evil.example", draftKey: "dk" },
      { id: "https://evil.example", draftKey: "dk" },
      { id: "../about", draftKey: "dk" },
      {
        id: LEGACY_WORK_REDIRECTS[0]?.sourceId ?? "cjp6xrngho9c",
        draftKey: "dk",
      },
      { id: "sample-company-a", draftKey: "   " },
      { id: "sample-company-a", draftKey: "bad key" },
      { id: "sample-company-a", draftKey: "bad\nkey" },
    ];

    for (const item of invalidInputs) {
      const fetchRawDraftWork = vi.fn();
      const enableDraftMode = vi.fn();
      const setPreviewCookie = vi.fn();

      const result = await handleDraftEnableRequest(
        {
          secret: VALID_PREVIEW_SECRET,
          id: item.id,
          draftKey: item.draftKey,
          configuredSecret: VALID_PREVIEW_SECRET,
        },
        { fetchRawDraftWork, enableDraftMode, setPreviewCookie },
      );

      expect(result.status).toBe(400);
      expect(fetchRawDraftWork).not.toHaveBeenCalled();
      expect(enableDraftMode).not.toHaveBeenCalled();
    }
  });

  it("上流未存在（404）や個別詳細なし実績（headline 空）は 404 で拒否し、Draft Mode を有効化しない", async () => {
    const enableDraftMode = vi.fn();
    const setPreviewCookie = vi.fn();

    const notFoundResult = await handleDraftEnableRequest(
      {
        secret: VALID_PREVIEW_SECRET,
        id: "unknown-work",
        draftKey: "dk-1",
        configuredSecret: VALID_PREVIEW_SECRET,
      },
      {
        fetchRawDraftWork: vi
          .fn()
          .mockResolvedValue({ ok: false, reason: "not_found" }),
        enableDraftMode,
        setPreviewCookie,
      },
    );
    expect(notFoundResult).toEqual({
      ok: false,
      status: 404,
      error: "not_found",
      message: "対象の実績が見つかりません",
    });

    const listOnlyResult = await handleDraftEnableRequest(
      {
        secret: VALID_PREVIEW_SECRET,
        id: "sample-event-e",
        draftKey: "dk-1",
        configuredSecret: VALID_PREVIEW_SECRET,
      },
      {
        fetchRawDraftWork: vi.fn().mockResolvedValue({
          ok: true,
          content: createValidDraftWorkRaw({
            id: "sample-event-e",
            headline: "",
          }),
        }),
        enableDraftMode,
        setPreviewCookie,
      },
    );
    expect(listOnlyResult).toEqual({
      ok: false,
      status: 404,
      error: "detail_not_available",
      message: "個別ページのない実績です",
    });
    expect(enableDraftMode).not.toHaveBeenCalled();
    expect(setPreviewCookie).not.toHaveBeenCalled();
  });

  it("上流通信失敗時は 502 を返し、ログや応答に URL・ドメイン・draftKey を漏らさない", async () => {
    const logError = vi.fn();
    const enableDraftMode = vi.fn();
    const setPreviewCookie = vi.fn();
    const upstreamError = Object.assign(
      new Error(
        "Failed: https://secret-domain.microcms.io/api/v1/works/sample-company-a?draftKey=secret-draft-key-999",
      ),
      {
        status: 500,
        url: "https://secret-domain.microcms.io/api/v1/works/sample-company-a?draftKey=secret-draft-key-999",
      },
    );

    const result = await handleDraftEnableRequest(
      {
        secret: VALID_PREVIEW_SECRET,
        id: "sample-company-a",
        draftKey: "secret-draft-key-999",
        configuredSecret: VALID_PREVIEW_SECRET,
      },
      {
        fetchRawDraftWork: vi.fn().mockRejectedValue(upstreamError),
        enableDraftMode,
        setPreviewCookie,
        logError,
      },
    );

    expect(result).toEqual({
      ok: false,
      status: 502,
      error: "upstream_fetch_failed",
      message: "下書きデータの取得に失敗しました",
    });
    expect(enableDraftMode).not.toHaveBeenCalled();
    const loggedText = JSON.stringify(logError.mock.calls);
    expect(loggedText).not.toContain("secret-domain");
    expect(loggedText).not.toContain("secret-draft-key-999");
    expect(loggedText).toContain("microCMS API がステータス 500 を返しました");
  });

  it("スキーマ違反や返却データの id 不一致時は 422 で拒否し、Draft Mode を有効化しない", async () => {
    const logError = vi.fn();
    const enableDraftMode = vi.fn();
    const setPreviewCookie = vi.fn();

    const invalidSchemaResult = await handleDraftEnableRequest(
      {
        secret: VALID_PREVIEW_SECRET,
        id: "sample-company-a",
        draftKey: "dk-1",
        configuredSecret: VALID_PREVIEW_SECRET,
      },
      {
        fetchRawDraftWork: vi.fn().mockResolvedValue({
          ok: true,
          content: createValidDraftWorkRaw({ kind: ["未定義の種別"] }),
        }),
        enableDraftMode,
        setPreviewCookie,
        logError,
      },
    );
    expect(invalidSchemaResult.status).toBe(422);

    const mismatchedIdResult = await handleDraftEnableRequest(
      {
        secret: VALID_PREVIEW_SECRET,
        id: "sample-company-a",
        draftKey: "dk-1",
        configuredSecret: VALID_PREVIEW_SECRET,
      },
      {
        fetchRawDraftWork: vi.fn().mockResolvedValue({
          ok: true,
          content: createValidDraftWorkRaw({ id: "sample-company-b" }),
        }),
        enableDraftMode,
        setPreviewCookie,
        logError,
      },
    );
    expect(mismatchedIdResult.status).toBe(422);
    expect(enableDraftMode).not.toHaveBeenCalled();
    expect(setPreviewCookie).not.toHaveBeenCalled();
  });

  it("正当なリクエスト（draftKey あり・空文字とも）で Draft Mode と Cookie を設定し /works/<id> への 307 を返す", async () => {
    for (const [rawDraftKey, expectedDraftKey] of [
      ["draft_key_abc123", "draft_key_abc123"],
      ["", undefined],
      [null, undefined],
    ] as const) {
      const fetchRawDraftWork = vi.fn().mockResolvedValue({
        ok: true,
        content: createValidDraftWorkRaw(),
      });
      const enableDraftMode = vi.fn();
      const setPreviewCookie = vi.fn();

      const result = await handleDraftEnableRequest(
        {
          secret: VALID_PREVIEW_SECRET,
          id: "sample-company-a",
          draftKey: rawDraftKey,
          configuredSecret: ` ${VALID_PREVIEW_SECRET}\n`,
        },
        {
          fetchRawDraftWork,
          enableDraftMode,
          setPreviewCookie,
        },
      );

      expect(result).toEqual({
        ok: true,
        status: 307,
        redirectPath: "/works/sample-company-a",
      });
      expect(fetchRawDraftWork).toHaveBeenCalledWith(
        "sample-company-a",
        expectedDraftKey,
      );
      expect(enableDraftMode).toHaveBeenCalledTimes(1);
      expect(setPreviewCookie).toHaveBeenCalledWith({
        id: "sample-company-a",
        draftKey: expectedDraftKey,
      });
    }
  });

  it("SafeFetchError のメッセージも安全にログ化する", async () => {
    const logError = vi.fn();
    const result = await handleDraftEnableRequest(
      {
        secret: VALID_PREVIEW_SECRET,
        id: "sample-company-a",
        draftKey: "dk",
        configuredSecret: VALID_PREVIEW_SECRET,
      },
      {
        fetchRawDraftWork: vi
          .fn()
          .mockRejectedValue(
            new SafeFetchError("microCMS API の取得がタイムアウトしました"),
          ),
        enableDraftMode: vi.fn(),
        setPreviewCookie: vi.fn(),
        logError,
      },
    );
    expect(result.status).toBe(502);
    expect(JSON.stringify(logError.mock.calls)).toContain(
      "microCMS API の取得がタイムアウトしました",
    );
  });
});

describe("isSameOriginPostRequest / handleDraftExitRequest", () => {
  it("Sec-Fetch-Site: same-origin のときは Origin: null（no-referrer ページからの送信）でも許可し、cross-site 等は拒否する", () => {
    expect(
      isSameOriginPostRequest({
        secFetchSite: "same-origin",
        origin: "null",
        host: "127.0.0.1:3100",
        forwardedHost: null,
      }),
    ).toBe(true);

    for (const disallowed of ["cross-site", "same-site", "none"]) {
      expect(
        isSameOriginPostRequest({
          secFetchSite: disallowed,
          origin: "http://127.0.0.1:3100",
          host: "127.0.0.1:3100",
          forwardedHost: null,
        }),
      ).toBe(false);
    }
  });

  it("Sec-Fetch-Site がない場合は Origin の host と X-Forwarded-Host / Host の一致のみで判定し、両方欠落や不一致は拒否する", () => {
    expect(
      isSameOriginPostRequest({
        secFetchSite: null,
        origin: "https://iraka-dev.vercel.app",
        host: "internal-host",
        forwardedHost: "iraka-dev.vercel.app, proxy.internal",
      }),
    ).toBe(true);

    expect(
      isSameOriginPostRequest({
        secFetchSite: null,
        origin: "http://127.0.0.1:3100",
        host: "127.0.0.1:3100",
        forwardedHost: null,
      }),
    ).toBe(true);

    for (const badCase of [
      {
        secFetchSite: null,
        origin: null,
        host: "127.0.0.1:3100",
        forwardedHost: null,
      },
      {
        secFetchSite: null,
        origin: "null",
        host: "127.0.0.1:3100",
        forwardedHost: null,
      },
      {
        secFetchSite: null,
        origin: "https://evil.example",
        host: "iraka-dev.vercel.app",
        forwardedHost: null,
      },
      {
        secFetchSite: null,
        origin: "javascript:alert(1)",
        host: "iraka-dev.vercel.app",
        forwardedHost: null,
      },
      {
        secFetchSite: null,
        origin: "https://iraka-dev.vercel.app",
        host: null,
        forwardedHost: null,
      },
    ]) {
      expect(isSameOriginPostRequest(badCase)).toBe(false);
    }
  });

  it("同一オリジン検証通過時のみ Draft Mode と Cookie を解除して /works への 303 を返し、違反時は 403 にする", async () => {
    const disableDraftMode = vi.fn();
    const clearPreviewCookie = vi.fn();

    const rejected = await handleDraftExitRequest(
      {
        secFetchSite: "cross-site",
        origin: "https://evil.example",
        host: "iraka-dev.vercel.app",
        forwardedHost: null,
      },
      { disableDraftMode, clearPreviewCookie },
    );
    expect(rejected).toEqual({
      ok: false,
      status: 403,
      error: "forbidden_origin",
      message: "不正なリクエスト元です",
    });
    expect(disableDraftMode).not.toHaveBeenCalled();
    expect(clearPreviewCookie).not.toHaveBeenCalled();

    const accepted = await handleDraftExitRequest(
      {
        secFetchSite: "same-origin",
        origin: "null",
        host: "127.0.0.1:3100",
        forwardedHost: null,
      },
      { disableDraftMode, clearPreviewCookie },
    );
    expect(accepted).toEqual({
      ok: true,
      status: 303,
      redirectPath: DRAFT_EXIT_REDIRECT_PATH,
    });
    expect(disableDraftMode).toHaveBeenCalledTimes(1);
    expect(clearPreviewCookie).toHaveBeenCalledTimes(1);
  });
});
