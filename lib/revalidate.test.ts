import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { handleRevalidateRequest } from "./revalidate";

const encoder = new TextEncoder();
const DUMMY_SECRET = "dummy-webhook-secret";

function signBody(
  body: string | Uint8Array,
  secret = DUMMY_SECRET,
): {
  rawBody: Uint8Array;
  signature: string;
} {
  const rawBody = typeof body === "string" ? encoder.encode(body) : body;
  const signature = createHmac("sha256", secret).update(rawBody).digest("hex");
  return { rawBody, signature };
}

const VALID_RAW_WORKS = [
  {
    id: "sample-work-1",
    name: "見本の会社",
    kind: ["コーポレート"],
    headline: "架空の見本見出し",
  },
];

describe("handleRevalidateRequest", () => {
  it("MICROCMS_WEBHOOK_SECRET 未設定・空白時は 503 を返し取得も再検証も実行しない", async () => {
    for (const secret of [undefined, "", "   "]) {
      const fetchRawWorks = vi.fn();
      const revalidateWorks = vi.fn();
      const logError = vi.fn();
      const { rawBody, signature } = signBody('{"api":"works"}');

      const result = await handleRevalidateRequest(
        { rawBody, signature, secret },
        { fetchRawWorks, revalidateWorks, logError },
      );

      expect(result.status).toBe(503);
      expect(result.body).toMatchObject({
        revalidated: false,
        error: "webhook_not_configured",
      });
      expect(fetchRawWorks).not.toHaveBeenCalled();
      expect(revalidateWorks).not.toHaveBeenCalled();
      expect(logError).toHaveBeenCalledTimes(1);
    }
  });

  it("署名の欠落・不一致時は 401 を返し取得も再検証も実行しない", async () => {
    const rawBody = encoder.encode('{"api":"works"}');

    for (const signature of [null, "", "invalid-signature"]) {
      const fetchRawWorks = vi.fn();
      const revalidateWorks = vi.fn();
      const logError = vi.fn();

      const result = await handleRevalidateRequest(
        { rawBody, signature, secret: DUMMY_SECRET },
        { fetchRawWorks, revalidateWorks, logError },
      );

      expect(result.status).toBe(401);
      expect(result.body).toMatchObject({
        revalidated: false,
        error: "invalid_signature",
      });
      expect(fetchRawWorks).not.toHaveBeenCalled();
      expect(revalidateWorks).not.toHaveBeenCalled();
    }
  });

  it("署名済みの空ボディ・不正 JSON・不正 UTF-8 バイト列は 400 を返し取得も再検証も実行しない", async () => {
    const cases: Uint8Array[] = [
      new Uint8Array(),
      encoder.encode("{invalid-json"),
      new Uint8Array([0xff, 0xfe, 0xfd]),
    ];

    for (const bytes of cases) {
      const { rawBody, signature } = signBody(bytes);
      const fetchRawWorks = vi.fn();
      const revalidateWorks = vi.fn();

      const result = await handleRevalidateRequest(
        { rawBody, signature, secret: DUMMY_SECRET },
        { fetchRawWorks, revalidateWorks, logError: vi.fn() },
      );

      expect(result.status).toBe(400);
      expect(result.body).toMatchObject({
        revalidated: false,
        error: "invalid_json",
      });
      expect(fetchRawWorks).not.toHaveBeenCalled();
      expect(revalidateWorks).not.toHaveBeenCalled();
    }
  });

  it("api が works 以外のペイロードは 400 を返し取得も再検証も実行しない", async () => {
    for (const body of ["{}", '{"api":"sites"}', '{"api":123}', '["works"]']) {
      const { rawBody, signature } = signBody(body);
      const fetchRawWorks = vi.fn();
      const revalidateWorks = vi.fn();

      const result = await handleRevalidateRequest(
        { rawBody, signature, secret: DUMMY_SECRET },
        { fetchRawWorks, revalidateWorks, logError: vi.fn() },
      );

      expect(result.status).toBe(400);
      expect(result.body).toMatchObject({
        revalidated: false,
        error: "unsupported_api",
      });
      expect(fetchRawWorks).not.toHaveBeenCalled();
      expect(revalidateWorks).not.toHaveBeenCalled();
    }
  });

  it("外部取得に失敗したときは 502 を返し再検証を実行せず、秘密情報を含めずログ出力する", async () => {
    const { rawBody, signature } = signBody(
      '{"api":"works","id":"sample-1","type":"edit"}',
    );
    const fetchRawWorks = vi.fn().mockRejectedValue(
      Object.assign(
        new Error("Network Error: https://secret-domain.microcms.io"),
        {
          status: 500,
          url: "https://secret-domain.microcms.io/api/v1/works",
        },
      ),
    );
    const revalidateWorks = vi.fn();
    const logError = vi.fn();

    const result = await handleRevalidateRequest(
      { rawBody, signature, secret: DUMMY_SECRET },
      { fetchRawWorks, revalidateWorks, logError },
    );

    expect(result.status).toBe(502);
    expect(result.body).toMatchObject({
      revalidated: false,
      error: "upstream_fetch_failed",
    });
    expect(fetchRawWorks).toHaveBeenCalledTimes(1);
    expect(revalidateWorks).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({
        level: "error",
        event: "revalidate_fetch_failed",
        api: "works",
        contentId: "sample-1",
        webhookType: "edit",
        message: "microCMS API がステータス 500 を返しました",
      }),
    );
    expect(JSON.stringify(logError.mock.calls)).not.toContain("secret-domain");
  });

  it("事前検証（parseWorks）に失敗したときは 422 を返し再検証を実行せず、未検証の不正 ID（] を含む値・重複含む）や許可外 type をログへ出さない", async () => {
    const { rawBody, signature } = signBody(
      '{"api":"works","id":"個人情報を含む不正ID","type":"unexpected-type"}',
    );
    const fetchRawWorks = vi.fn().mockResolvedValue([
      {
        id: "ok]dummy@example.com",
        name: "見本の会社1",
        kind: ["コーポレート"],
      },
      {
        id: "ok]dummy@example.com",
        name: "見本の会社2",
        kind: ["コーポレート"],
      },
    ]);
    const revalidateWorks = vi.fn();
    const logError = vi.fn();

    const result = await handleRevalidateRequest(
      { rawBody, signature, secret: DUMMY_SECRET },
      { fetchRawWorks, revalidateWorks, logError },
    );

    expect(result.status).toBe(422);
    expect(result.body).toMatchObject({
      revalidated: false,
      error: "validation_failed",
    });
    expect(fetchRawWorks).toHaveBeenCalledTimes(1);
    expect(revalidateWorks).not.toHaveBeenCalled();

    const logged = logError.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(logged).toMatchObject({
      level: "error",
      event: "revalidate_validation_failed",
      api: "works",
      message: expect.stringContaining("[index=0] id:"),
    });
    expect(logged.contentId).toBeUndefined();
    expect(logged.webhookType).toBeUndefined();
    expect(JSON.stringify(logged)).not.toContain("個人情報");
    expect(JSON.stringify(logged)).not.toContain("dummy@example.com");
    expect(JSON.stringify(logged)).not.toContain("unexpected-type");
  });

  it("署名と事前検証を通過したときのみ取得後に works タグを再検証し 200 を返す", async () => {
    const callOrder: string[] = [];
    const { rawBody, signature } = signBody(
      '{"api":"works","id":null,"type":null,"extra":true}',
    );
    const fetchRawWorks = vi.fn().mockImplementation(async () => {
      callOrder.push("fetch");
      return VALID_RAW_WORKS;
    });
    const revalidateWorks = vi.fn().mockImplementation((tag: string) => {
      callOrder.push(`revalidate:${tag}`);
    });
    const logError = vi.fn();

    const result = await handleRevalidateRequest(
      { rawBody, signature, secret: DUMMY_SECRET },
      { fetchRawWorks, revalidateWorks, logError },
    );

    expect(result).toEqual({
      status: 200,
      body: {
        revalidated: true,
        api: "works",
        count: 1,
      },
    });
    expect(callOrder).toEqual(["fetch", "revalidate:works"]);
    expect(logError).not.toHaveBeenCalled();
  });
});
