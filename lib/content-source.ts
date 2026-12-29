export type ContentSource = "sample" | "microcms";

export interface ContentSourceEnv {
  readonly CONTENT_SOURCE?: string;
  readonly VERCEL_ENV?: string;
  readonly MICROCMS_WEBHOOK_SECRET?: string;
}

export interface MicroCmsCredentialsEnv {
  readonly MICROCMS_SERVICE_DOMAIN?: string;
  readonly MICROCMS_API_KEY?: string;
}

export interface MicroCmsCredentials {
  readonly serviceDomain: string;
  readonly apiKey: string;
}

export interface MicroCmsListClient {
  readonly getAllContents: (args: {
    endpoint: string;
    customRequestInit?: Omit<RequestInit, "method" | "headers" | "body">;
  }) => Promise<unknown>;
  readonly getList: (args: {
    endpoint: string;
    queries?: { limit?: number };
    customRequestInit?: Omit<RequestInit, "method" | "headers" | "body">;
  }) => Promise<unknown>;
}

const SERVICE_DOMAIN_PATTERN = /^[a-z0-9-]+$/i;
const SAFE_API_KEY_PATTERN = /^[\x21-\x7e]+$/;

/** 環境変数の設定不備や本番ガード違反を表すエラー（メッセージに秘密値を含めない） */
export class ContentSourceConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentSourceConfigError";
  }
}

/** 秘密情報や上流の詳細を除去済みの外部取得エラー（元の例外を cause にも保持しない） */
export class SafeFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafeFetchError";
  }
}

/**
 * 実績データの取得元を解決し、本番環境での見本データ誤公開・Webhook シークレット未設定を防ぐ。
 * - 不正な CONTENT_SOURCE 値は全環境でエラーにする（フェイルクローズ）
 * - VERCEL_ENV === "production" では CONTENT_SOURCE=microcms と MICROCMS_WEBHOOK_SECRET を必須にする
 * - それ以外の環境では未設定時に "sample" を既定とする
 */
export function resolveContentSource(env: ContentSourceEnv): ContentSource {
  const rawSource = env.CONTENT_SOURCE?.trim() ?? "";
  if (rawSource !== "" && rawSource !== "sample" && rawSource !== "microcms") {
    throw new ContentSourceConfigError(
      'CONTENT_SOURCE の値が不正です（"sample" または "microcms" を指定してください）',
    );
  }

  const isProduction = env.VERCEL_ENV === "production";
  if (isProduction) {
    if (rawSource !== "microcms") {
      throw new ContentSourceConfigError(
        "本番環境では CONTENT_SOURCE=microcms を設定してください",
      );
    }
    const webhookSecret = env.MICROCMS_WEBHOOK_SECRET?.trim() ?? "";
    if (webhookSecret.length === 0) {
      throw new ContentSourceConfigError(
        "本番環境では MICROCMS_WEBHOOK_SECRET を設定してください",
      );
    }
    return "microcms";
  }

  return rawSource === "microcms" ? "microcms" : "sample";
}

/**
 * microCMS 接続用のサービスドメインと API キーを検証して返す。
 * 前後の空白・改行はトリムして正規化し、トリム後に使用不可文字（内部の改行・空白・制御文字など）があれば拒否する。
 * エラーメッセージに環境変数の値は含めない。
 */
export function resolveMicroCmsCredentials(
  env: MicroCmsCredentialsEnv,
): MicroCmsCredentials {
  const serviceDomain = env.MICROCMS_SERVICE_DOMAIN?.trim() ?? "";
  const apiKey = env.MICROCMS_API_KEY?.trim() ?? "";

  if (serviceDomain.length === 0 || apiKey.length === 0) {
    throw new ContentSourceConfigError(
      "MICROCMS_SERVICE_DOMAIN と MICROCMS_API_KEY を設定してください",
    );
  }

  if (!SERVICE_DOMAIN_PATTERN.test(serviceDomain)) {
    throw new ContentSourceConfigError(
      "MICROCMS_SERVICE_DOMAIN はサブドメイン名（半角英数字とハイフン）のみを指定してください",
    );
  }

  if (!SAFE_API_KEY_PATTERN.test(apiKey)) {
    throw new ContentSourceConfigError(
      "MICROCMS_API_KEY に使用できない文字（内部の改行・空白・制御文字など）が含まれています",
    );
  }

  return { serviceDomain, apiKey };
}

function isAbortOrTimeoutError(value: unknown): boolean {
  if (!(value instanceof Error)) {
    return false;
  }
  return value.name === "TimeoutError" || value.name === "AbortError";
}

/**
 * 外部取得エラーをログ出力用に要約する。
 * サービスドメインを含む URL や API キーなどの秘密情報をログへ漏らさない。
 */
export function summarizeFetchError(error: unknown): string {
  if (
    error instanceof ContentSourceConfigError ||
    error instanceof SafeFetchError
  ) {
    return error.message;
  }

  if (error instanceof Error) {
    const record = error as Error & {
      status?: unknown;
      originalError?: unknown;
    };

    if (typeof record.status === "number" && Number.isInteger(record.status)) {
      return `microCMS API がステータス ${record.status} を返しました`;
    }

    if (
      isAbortOrTimeoutError(error) ||
      isAbortOrTimeoutError(record.originalError)
    ) {
      return "microCMS API の取得がタイムアウトしました";
    }
  }

  return "microCMS API からの取得に失敗しました";
}

/**
 * 外部取得エラーを秘密情報を含まない安全な例外へ変換する。
 * Next.js の内部ログへ元の例外（URL・API キー・上流エラー断片）が出ないよう cause も保持しない。
 */
export function toSafeFetchError(error: unknown): Error {
  if (
    error instanceof ContentSourceConfigError ||
    error instanceof SafeFetchError
  ) {
    return error;
  }
  return new SafeFetchError(summarizeFetchError(error));
}

/**
 * microCMS クライアントから全件取得し、不正応答・部分欠損・秘密情報を含む例外を安全に遮断する。
 * - getAllContents は totalCount 欠落や部分返却でもそのまま配列を返すため、
 *   同じタイムアウト信号で getList(limit=0) の totalCount と取得件数の一致を確認する
 * - SDK 例外は秘密情報を含まない SafeFetchError へ変換して再送出する
 */
export async function fetchAllContentsSafely(
  client: MicroCmsListClient,
  endpoint: string,
  timeoutMs: number,
): Promise<unknown[]> {
  const customRequestInit = {
    cache: "no-store" as const,
    signal: AbortSignal.timeout(timeoutMs),
  };

  let rawContents: unknown;
  try {
    rawContents = await client.getAllContents({
      endpoint,
      customRequestInit,
    });
  } catch (error) {
    throw toSafeFetchError(error);
  }

  if (!Array.isArray(rawContents)) {
    throw new SafeFetchError("microCMS API の応答形式が不正です");
  }

  let meta: unknown;
  try {
    meta = await client.getList({
      endpoint,
      queries: { limit: 0 },
      customRequestInit,
    });
  } catch (error) {
    throw toSafeFetchError(error);
  }

  const totalCount =
    typeof meta === "object" && meta !== null && !Array.isArray(meta)
      ? (meta as Record<string, unknown>).totalCount
      : undefined;

  if (
    typeof totalCount !== "number" ||
    !Number.isInteger(totalCount) ||
    totalCount < 0 ||
    rawContents.length !== totalCount
  ) {
    throw new SafeFetchError("microCMS API の応答形式が不正です");
  }

  return rawContents;
}
