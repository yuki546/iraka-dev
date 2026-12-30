import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { draftEnableMock, cookieSetMock, fetchRawDraftWorkMock } = vi.hoisted(
  () => ({
    draftEnableMock: vi.fn(),
    cookieSetMock: vi.fn(),
    fetchRawDraftWorkMock: vi.fn(),
  }),
);

vi.mock("next/headers", () => ({
  draftMode: vi.fn(async () => ({ enable: draftEnableMock })),
  cookies: vi.fn(async () => ({ set: cookieSetMock })),
}));

vi.mock("@/lib/works", () => ({
  fetchRawDraftWork: fetchRawDraftWorkMock,
}));

import {
  DRAFT_PREVIEW_COOKIE_NAME,
  parseDraftPreviewCookie,
} from "@/lib/draft";
import { GET, HEAD } from "./route";

const DUMMY_PREVIEW_SECRET = "dummy_preview_secret_token_0123456789";

describe("GET /api/draft", () => {
  const originalSecret = process.env.MICROCMS_PREVIEW_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.MICROCMS_PREVIEW_SECRET = DUMMY_PREVIEW_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.MICROCMS_PREVIEW_SECRET;
    } else {
      process.env.MICROCMS_PREVIEW_SECRET = originalSecret;
    }
  });

  it("正当なリクエスト時に Draft Mode と Cookie を設定し、相対 Location と抑止ヘッダー付きで 307 を返す", async () => {
    fetchRawDraftWorkMock.mockResolvedValue({
      ok: true,
      content: {
        id: "sample-company-a",
        name: "見本の会社A",
        kind: ["コーポレート"],
        headline: "架空の見本見出し",
      },
    });

    const response = await GET(
      new Request(
        `http://localhost/api/draft?secret=${DUMMY_PREVIEW_SECRET}&id=sample-company-a&draftKey=dk_01`,
      ),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/works/sample-company-a");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(draftEnableMock).toHaveBeenCalledTimes(1);
    expect(cookieSetMock).toHaveBeenCalledWith(
      DRAFT_PREVIEW_COOKIE_NAME,
      expect.any(String),
      expect.objectContaining({
        path: "/",
        httpOnly: true,
        sameSite: "lax",
      }),
    );
    const signedCookieValue = cookieSetMock.mock.calls[0]?.[1] as string;
    expect(
      parseDraftPreviewCookie(signedCookieValue, DUMMY_PREVIEW_SECRET),
    ).toEqual({
      id: "sample-company-a",
      draftKey: "dk_01",
    });
  });

  it("不正シークレット時は 401 を返し、Draft Mode も Cookie も設定しない", async () => {
    const response = await GET(
      new Request(
        "http://localhost/api/draft?secret=wrong_preview_secret_token_0123456789&id=sample-company-a&draftKey=dk_01",
      ),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(draftEnableMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
    expect(fetchRawDraftWorkMock).not.toHaveBeenCalled();
  });

  it("MICROCMS_PREVIEW_SECRET 未設定時は 503 を返し、フェイルクローズする", async () => {
    delete process.env.MICROCMS_PREVIEW_SECRET;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await GET(
        new Request(
          `http://localhost/api/draft?secret=${DUMMY_PREVIEW_SECRET}&id=sample-company-a`,
        ),
      );

      expect(response.status).toBe(503);
      expect(draftEnableMock).not.toHaveBeenCalled();
      expect(cookieSetMock).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("HEAD リクエストは GET へ自動委譲せず 405 と Allow: GET を返し、外部取得や Cookie 発行を行わない", () => {
    const response = HEAD();

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(fetchRawDraftWorkMock).not.toHaveBeenCalled();
    expect(draftEnableMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
  });
});
