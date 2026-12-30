import { beforeEach, describe, expect, it, vi } from "vitest";

const { draftDisableMock, cookieSetMock } = vi.hoisted(() => ({
  draftDisableMock: vi.fn(),
  cookieSetMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  draftMode: vi.fn(async () => ({ disable: draftDisableMock })),
  cookies: vi.fn(async () => ({ set: cookieSetMock })),
}));

import { DRAFT_PREVIEW_COOKIE_NAME } from "@/lib/draft";
import { POST } from "./route";

describe("POST /api/draft/exit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("同一オリジン POST で Draft Mode と下書き Cookie を解除し、/works への 303 を返す", async () => {
    const response = await POST(
      new Request("http://127.0.0.1:3100/api/draft/exit", {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
          host: "127.0.0.1:3100",
        },
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/works");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(draftDisableMock).toHaveBeenCalledTimes(1);
    expect(cookieSetMock).toHaveBeenCalledWith(
      DRAFT_PREVIEW_COOKIE_NAME,
      "",
      expect.objectContaining({
        path: "/",
        httpOnly: true,
        expires: new Date(0),
      }),
    );
  });

  it("クロスサイト POST は 403 で拒否し、状態を解除しない", async () => {
    const response = await POST(
      new Request("http://127.0.0.1:3100/api/draft/exit", {
        method: "POST",
        headers: {
          "sec-fetch-site": "cross-site",
          origin: "https://evil.example",
          host: "127.0.0.1:3100",
        },
      }),
    );

    expect(response.status).toBe(403);
    expect(draftDisableMock).not.toHaveBeenCalled();
    expect(cookieSetMock).not.toHaveBeenCalled();
  });
});
