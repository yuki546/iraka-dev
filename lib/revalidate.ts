import { z } from "zod";
import { summarizeFetchError } from "@/lib/content-source";
import { isValidMicroCmsSignature } from "@/lib/secrets";
import { WORKS_CACHE_TAG } from "@/lib/works/cache";
import { parseWorks, type Work } from "@/lib/works/schema";

const revalidatePayloadSchema = z.object({
  api: z.literal("works"),
});

const SAFE_WEBHOOK_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const ALLOWED_WEBHOOK_TYPES = new Set([
  "new",
  "edit",
  "delete",
  "published",
  "updated",
  "deleted",
  "unpublished",
]);

export interface RevalidateRequestInput {
  readonly rawBody: Uint8Array;
  readonly signature: string | null;
  readonly secret: string | undefined;
}

export interface RevalidateDependencies {
  readonly fetchRawWorks: () => Promise<unknown>;
  readonly revalidateWorks: (tag: string) => void;
  readonly formatFetchError?: (error: unknown) => string;
  readonly logError?: (entry: Record<string, unknown>) => void;
}

export type RevalidateResponseBody =
  | {
      readonly revalidated: true;
      readonly api: "works";
      readonly count: number;
    }
  | {
      readonly revalidated: false;
      readonly error:
        | "webhook_not_configured"
        | "invalid_signature"
        | "invalid_json"
        | "unsupported_api"
        | "upstream_fetch_failed"
        | "validation_failed";
      readonly message: string;
    };

export interface RevalidateResult {
  readonly status: 200 | 400 | 401 | 422 | 502 | 503;
  readonly body: RevalidateResponseBody;
}

function defaultLogError(entry: Record<string, unknown>): void {
  console.error(JSON.stringify(entry));
}

function extractWebhookLogMeta(payload: unknown): {
  readonly contentId?: string;
  readonly webhookType?: string;
} {
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return {};
  }
  const record = payload as Record<string, unknown>;
  const contentId =
    typeof record.id === "string" && SAFE_WEBHOOK_ID_PATTERN.test(record.id)
      ? record.id
      : undefined;
  const webhookType =
    typeof record.type === "string" && ALLOWED_WEBHOOK_TYPES.has(record.type)
      ? record.type
      : undefined;

  return {
    ...(contentId !== undefined ? { contentId } : {}),
    ...(webhookType !== undefined ? { webhookType } : {}),
  };
}

/**
 * microCMS Webhook 再検証リクエストを検証し、最新データの事前検証に通った場合のみ
 * キャッシュタグの再検証を実行する純粋ハンドラー。
 */
export async function handleRevalidateRequest(
  input: RevalidateRequestInput,
  deps: RevalidateDependencies,
): Promise<RevalidateResult> {
  const logError = deps.logError ?? defaultLogError;
  const formatFetchError = deps.formatFetchError ?? summarizeFetchError;

  const secret = input.secret?.trim();
  if (!secret) {
    logError({
      level: "error",
      event: "revalidate_secret_missing",
      message: "MICROCMS_WEBHOOK_SECRET が未設定です",
    });
    return {
      status: 503,
      body: {
        revalidated: false,
        error: "webhook_not_configured",
        message: "Webhook の設定が未完了です",
      },
    };
  }

  if (!isValidMicroCmsSignature(input.rawBody, input.signature, secret)) {
    return {
      status: 401,
      body: {
        revalidated: false,
        error: "invalid_signature",
        message: "署名が正しくありません",
      },
    };
  }

  let parsedBody: unknown;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      input.rawBody,
    );
    parsedBody = JSON.parse(text);
  } catch {
    return {
      status: 400,
      body: {
        revalidated: false,
        error: "invalid_json",
        message: "リクエスト本文が不正な JSON です",
      },
    };
  }

  const payload = revalidatePayloadSchema.safeParse(parsedBody);
  if (!payload.success) {
    return {
      status: 400,
      body: {
        revalidated: false,
        error: "unsupported_api",
        message: "対象外の API です",
      },
    };
  }

  const logMeta = extractWebhookLogMeta(parsedBody);

  let rawWorks: unknown;
  try {
    rawWorks = await deps.fetchRawWorks();
  } catch (error) {
    logError({
      level: "error",
      event: "revalidate_fetch_failed",
      api: payload.data.api,
      ...logMeta,
      message: formatFetchError(error),
    });
    return {
      status: 502,
      body: {
        revalidated: false,
        error: "upstream_fetch_failed",
        message: "実績データの取得に失敗したため再検証を中止しました",
      },
    };
  }

  let works: Work[];
  try {
    works = parseWorks(rawWorks);
  } catch (error) {
    logError({
      level: "error",
      event: "revalidate_validation_failed",
      api: payload.data.api,
      ...logMeta,
      message:
        error instanceof Error
          ? error.message
          : "実績データの検証に失敗しました",
    });
    return {
      status: 422,
      body: {
        revalidated: false,
        error: "validation_failed",
        message: "実績データの検証に失敗したため再検証を中止しました",
      },
    };
  }

  deps.revalidateWorks(WORKS_CACHE_TAG);

  return {
    status: 200,
    body: {
      revalidated: true,
      api: payload.data.api,
      count: works.length,
    },
  };
}
