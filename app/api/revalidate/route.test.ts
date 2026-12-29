import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { revalidateTagMock, fetchRawWorksMock } = vi.hoisted(() => ({
  revalidateTagMock: vi.fn(),
  fetchRawWorksMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidateTag: revalidateTagMock,
}));

vi.mock("@/lib/works", () => ({
  fetchRawWorks: fetchRawWorksMock,
}));

import { POST } from "./route";

const DUMMY_SECRET = "dummy-route-webhook-secret";

function createSignedRequest(
  body: string,
  options?: { signature?: string | null; secret?: string },
): Request {
  const secret = options?.secret ?? DUMMY_SECRET;
  const headers = new Headers();
  if (options?.signature === undefined) {
    const signature = createHmac("sha256", secret).update(body).digest("hex");
    headers.set("x-microcms-signature", signature);
  } else if (options.signature !== null) {
    headers.set("x-microcms-signature", options.signature);
  }

  return new Request("http://localhost/api/revalidate", {
    method: "POST",
    headers,
    body,
  });
}

describe("POST /api/revalidate", () => {
  const originalSecret = process.env.MICROCMS_WEBHOOK_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.MICROCMS_WEBHOOK_SECRET = DUMMY_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.MICROCMS_WEBHOOK_SECRET;
    } else {
      process.env.MICROCMS_WEBHOOK_SECRET = originalSecret;
    }
  });

  it("正当な署名と事前検証通過時に revalidateTag('works', { expire: 0 }) を呼び Cache-Control: no-store 付きで 200 を返す", async () => {
    fetchRawWorksMock.mockResolvedValue([
      {
        id: "sample-work-1",
        name: "見本の会社",
        kind: ["コーポレート"],
      },
    ]);

    const response = await POST(createSignedRequest('{"api":"works"}'));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      revalidated: true,
      api: "works",
      count: 1,
    });
    expect(revalidateTagMock).toHaveBeenCalledTimes(1);
    expect(revalidateTagMock).toHaveBeenCalledWith("works", { expire: 0 });
  });

  it("x-microcms-signature ヘッダーの欠落時は 401 を返し revalidateTag を呼ばない", async () => {
    const response = await POST(
      createSignedRequest('{"api":"works"}', { signature: null }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchRawWorksMock).not.toHaveBeenCalled();
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it("MICROCMS_WEBHOOK_SECRET 未設定時は 503 を返し revalidateTag を呼ばない", async () => {
    delete process.env.MICROCMS_WEBHOOK_SECRET;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await POST(createSignedRequest('{"api":"works"}'));

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(fetchRawWorksMock).not.toHaveBeenCalled();
      expect(revalidateTagMock).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("署名済み空ボディは 400 を返し revalidateTag を呼ばない", async () => {
    const response = await POST(createSignedRequest(""));

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchRawWorksMock).not.toHaveBeenCalled();
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });
});
