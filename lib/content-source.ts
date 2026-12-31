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
  readonly getList: (args: {
    endpoint: string;
    queries?: { limit?: number; offset?: number };
    customRequestInit?: Omit<RequestInit, "method" | "headers" | "body">;
  }) => Promise<unknown>;
}

export interface MicroCmsDetailClient {
  readonly getListDetail: (args: {
    endpoint: string;
    contentId: string;
    queries?: { draftKey?: string };
    customRequestInit?: Omit<RequestInit, "method" | "headers" | "body">;
  }) => Promise<unknown>;
}

export type FetchDetailResult =
  | { readonly ok: true; readonly content: unknown }
  | { readonly ok: false; readonly reason: "not_found" };

const SERVICE_DOMAIN_PATTERN = /^[a-z0-9-]+$/i;
const SAFE_API_KEY_PATTERN = /^[\x21-\x7e]+$/;
const MICROCMS_PAGE_LIMIT = 100;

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
 * 実績・限定公開データの取得元を解決し、本番環境での見本データ誤公開・Webhook シークレット未設定を防ぐ。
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

function isNotFoundStatusError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const record = error as Error & { status?: unknown };
  return record.status === 404;
}

/**
 * 外部取得エラーをログ出力用に要約する。
 * サービスドメインを含む URL や API キー・draftKey などの秘密情報をログへ漏らさない。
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
 * Next.js の内部ログへ元の例外（URL・API キー・draftKey・上流エラー断片）が出ないよう cause も保持しない。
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

function parseListPage(response: unknown): {
  readonly contents: unknown[];
  readonly totalCount: number;
} {
  if (
    typeof response !== "object" ||
    response === null ||
    Array.isArray(response)
  ) {
    throw new SafeFetchError("microCMS API の応答形式が不正です");
  }
  const record = response as Record<string, unknown>;
  if (
    !Array.isArray(record.contents) ||
    typeof record.totalCount !== "number" ||
    !Number.isInteger(record.totalCount) ||
    record.totalCount < 0
  ) {
    throw new SafeFetchError("microCMS API の応答形式が不正です");
  }
  return {
    contents: record.contents,
    totalCount: record.totalCount,
  };
}

/**
 * microCMS の一覧 API（getList）を 100 件単位で順に呼び出し、全件を安全に取得する。
 * - 100 件以下は 1 回のリクエストで完結し、本文と同じ応答内の totalCount と取得件数を照合する
 * - 応答形式の不正と、取得件数が totalCount と一致しない部分欠損・不整合を区別して SafeFetchError で失敗させる
 * - 全ページで cache: "no-store" と共有の AbortSignal.timeout を使用し、SDK 例外は秘密情報を除いて再送出する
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

  const collected: unknown[] = [];
  let expectedTotalCount: number | undefined;
  let offset = 0;

  while (true) {
    let rawPage: unknown;
    try {
      rawPage = await client.getList({
        endpoint,
        queries: { limit: MICROCMS_PAGE_LIMIT, offset },
        customRequestInit,
      });
    } catch (error) {
      throw toSafeFetchError(error);
    }

    const { contents, totalCount } = parseListPage(rawPage);
    if (expectedTotalCount === undefined) {
      expectedTotalCount = totalCount;
    } else if (totalCount !== expectedTotalCount) {
      throw new SafeFetchError("取得件数が totalCount と一致しません");
    }

    collected.push(...contents);

    if (collected.length === expectedTotalCount) {
      return collected;
    }

    if (collected.length > expectedTotalCount || contents.length === 0) {
      throw new SafeFetchError("取得件数が totalCount と一致しません");
    }

    offset += contents.length;
  }
}

/**
 * microCMS の単体取得 API（getListDetail）を安全に呼び出す。
 * - draftKey が空文字または未指定の場合は queries から除外し、不要な空クエリ送信を防ぐ
 * - 上流の 404 は無害化前に判別して `{ ok: false, reason: "not_found" }` として返す
 * - その他の例外は URL・サービスドメイン・API キー・draftKey を除去した SafeFetchError に変換して投げる
 */
export async function fetchDetailSafely(
  client: MicroCmsDetailClient,
  options: {
    readonly endpoint: string;
    readonly contentId: string;
    readonly draftKey?: string;
    readonly timeoutMs: number;
  },
): Promise<FetchDetailResult> {
  const normalizedDraftKey = options.draftKey?.trim() || undefined;

  let rawContent: unknown;
  try {
    rawContent = await client.getListDetail({
      endpoint: options.endpoint,
      contentId: options.contentId,
      ...(normalizedDraftKey !== undefined
        ? { queries: { draftKey: normalizedDraftKey } }
        : {}),
      customRequestInit: {
        cache: "no-store",
        signal: AbortSignal.timeout(options.timeoutMs),
      },
    });
  } catch (error) {
    if (isNotFoundStatusError(error)) {
      return { ok: false, reason: "not_found" };
    }
    throw toSafeFetchError(error);
  }

  if (
    typeof rawContent !== "object" ||
    rawContent === null ||
    Array.isArray(rawContent)
  ) {
    throw new SafeFetchError("microCMS API の応答形式が不正です");
  }

  return { ok: true, content: rawContent };
}
