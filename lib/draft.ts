import { createHmac } from "node:crypto";
import { z } from "zod";
import {
  type FetchDetailResult,
  summarizeFetchError,
} from "@/lib/content-source";
import {
  isConfiguredUrlSafeSecret,
  isSameSecret,
  isValidUrlSafeSecret,
  normalizeUrlSafeSecret,
} from "@/lib/secrets";
import { hasWorkDetail } from "@/lib/works/detail";
import { isLegacyWorkRedirectId } from "@/lib/works/redirects";
import { parseWork, type Work } from "@/lib/works/schema";

/** 下書きプレビュー対象の id と draftKey を保持する HMAC 署名付きセッション Cookie 名 */
export const DRAFT_PREVIEW_COOKIE_NAME = "iraka_draft_preview";

/** 下書きプレビュー Cookie の有効期間（秒・12 時間） */
export const DRAFT_PREVIEW_COOKIE_TTL_SECONDS = 12 * 60 * 60;

/** HMAC 署名の用途分離（ドメイン分離）接頭辞 */
export const DRAFT_PREVIEW_COOKIE_SIGNATURE_PREFIX = "iraka_draft_preview:v1:";

/** プレビュー終了後の安全な固定遷移先（未公開下書き閲覧中でも 404 にならない一覧ページ） */
export const DRAFT_EXIT_REDIRECT_PATH = "/works";

/** 下書きプレビュー API 応答に共通付与するキャッシュ・インデックス・リファラ抑止ヘッダー */
export const DRAFT_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

const DRAFT_WORK_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const DRAFT_KEY_PATTERN = /^[\x21-\x7e]{1,256}$/;
const BASE64URL_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;
const HEX_SHA256_PATTERN = /^[0-9a-f]{64}$/;

const draftCookiePayloadSchema = z.object({
  id: z
    .string()
    .regex(DRAFT_WORK_ID_PATTERN)
    .refine((id) => !isLegacyWorkRedirectId(id)),
  draftKey: z.string().regex(DRAFT_KEY_PATTERN).optional(),
  exp: z.number().int().positive(),
});

export interface DraftPreviewCookiePayload {
  readonly id: string;
  readonly draftKey?: string;
}

export interface DraftCookieTimeOptions {
  readonly nowMs?: number;
  readonly ttlSeconds?: number;
}

export interface DraftCookieOptions {
  readonly path: "/";
  readonly httpOnly: true;
  readonly sameSite: "lax";
  readonly secure: boolean;
  readonly expires?: Date;
}

export interface DraftEnableRequestInput {
  readonly secret: string | null;
  readonly id: string | null;
  readonly draftKey: string | null;
  readonly configuredSecret: string | undefined;
}

export interface DraftEnableDependencies {
  readonly fetchRawDraftWork: (
    id: string,
    draftKey?: string,
  ) => Promise<FetchDetailResult>;
  readonly enableDraftMode: () => Promise<void> | void;
  readonly setPreviewCookie: (
    signedCookieValue: string,
  ) => Promise<void> | void;
  readonly formatFetchError?: (error: unknown) => string;
  readonly logError?: (entry: Record<string, unknown>) => void;
}

export type DraftEnableErrorCode =
  | "draft_not_configured"
  | "invalid_secret"
  | "invalid_params"
  | "not_found"
  | "detail_not_available"
  | "validation_failed"
  | "upstream_fetch_failed";

export type DraftEnableResult =
  | {
      readonly ok: true;
      readonly status: 307;
      readonly redirectPath: string;
    }
  | {
      readonly ok: false;
      readonly status: 400 | 401 | 404 | 422 | 502 | 503;
      readonly error: DraftEnableErrorCode;
      readonly message: string;
    };

export interface SameOriginCheckHeaders {
  readonly secFetchSite: string | null;
  readonly origin: string | null;
  readonly host: string | null;
  readonly forwardedHost: string | null;
  readonly forwardedProto?: string | null;
  readonly requestProtocol?: string | null;
}

export interface DraftExitDependencies {
  readonly disableDraftMode: () => Promise<void> | void;
  readonly clearPreviewCookie: () => Promise<void> | void;
}

export type DraftExitResult =
  | {
      readonly ok: true;
      readonly status: 303;
      readonly redirectPath: typeof DRAFT_EXIT_REDIRECT_PATH;
    }
  | {
      readonly ok: false;
      readonly status: 403;
      readonly error: "forbidden_origin";
      readonly message: string;
    };

function defaultLogError(entry: Record<string, unknown>): void {
  console.error(JSON.stringify(entry));
}

function isValidDraftWorkId(value: string | null): value is string {
  return (
    typeof value === "string" &&
    DRAFT_WORK_ID_PATTERN.test(value) &&
    !isLegacyWorkRedirectId(value)
  );
}

function parseDraftKeyParam(
  rawDraftKey: string | null,
): { readonly ok: true; readonly value?: string } | { readonly ok: false } {
  if (rawDraftKey === null || rawDraftKey === "") {
    return { ok: true, value: undefined };
  }
  if (!DRAFT_KEY_PATTERN.test(rawDraftKey)) {
    return { ok: false };
  }
  return { ok: true, value: rawDraftKey };
}

function signCookieSegment(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${DRAFT_PREVIEW_COOKIE_SIGNATURE_PREFIX}${encodedPayload}`)
    .digest("hex");
}

/**
 * 下書きプレビュー用セッション Cookie の属性を組み立てる。
 * Next.js の `__prerender_bypass` と同じセッション寿命（maxAge 指定なし）に揃える。
 */
export function buildDraftPreviewCookieOptions(
  isSecure: boolean,
): DraftCookieOptions {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
  };
}

/** 下書きプレビュー用セッション Cookie を即時失効させる属性を組み立てる */
export function buildExpiredDraftPreviewCookieOptions(
  isSecure: boolean,
): DraftCookieOptions {
  return {
    ...buildDraftPreviewCookieOptions(isSecure),
    expires: new Date(0),
  };
}

/**
 * 下書きプレビュー情報を有効期限（exp）と用途分離接頭辞つきの HMAC-SHA256 署名 Cookie 値（`<base64url>.<hmac>`）に直列化する。
 */
export function serializeDraftPreviewCookie(
  payload: DraftPreviewCookiePayload,
  configuredSecret: string | undefined,
  options?: DraftCookieTimeOptions,
): string {
  const normalizedSecret = normalizeUrlSafeSecret(configuredSecret);
  if (!normalizedSecret) {
    throw new Error("MICROCMS_PREVIEW_SECRET が未設定または形式不正です");
  }
  const nowSeconds = Math.floor((options?.nowMs ?? Date.now()) / 1000);
  const ttlSeconds = options?.ttlSeconds ?? DRAFT_PREVIEW_COOKIE_TTL_SECONDS;
  const exp = nowSeconds + ttlSeconds;

  const json = JSON.stringify({
    id: payload.id,
    ...(payload.draftKey !== undefined ? { draftKey: payload.draftKey } : {}),
    exp,
  });
  const encodedPayload = Buffer.from(json, "utf8").toString("base64url");
  const signature = signCookieSegment(encodedPayload, normalizedSecret);
  return `${encodedPayload}.${signature}`;
}

/**
 * HMAC-SHA256 署名付き Cookie 文字列を定数時間で署名検証・有効期限（exp）確認したうえで復元する。
 * シークレット未設定・シークレット変更後・用途違い署名・期限切れ・改ざん・形式不正時はすべて undefined を返す。
 */
export function parseDraftPreviewCookie(
  rawValue: string | undefined,
  configuredSecret: string | undefined,
  options?: Pick<DraftCookieTimeOptions, "nowMs">,
): DraftPreviewCookiePayload | undefined {
  const normalizedSecret = normalizeUrlSafeSecret(configuredSecret);
  if (!normalizedSecret || !rawValue || rawValue.length > 2048) {
    return undefined;
  }

  const dotIndex = rawValue.indexOf(".");
  if (dotIndex <= 0 || rawValue.indexOf(".", dotIndex + 1) !== -1) {
    return undefined;
  }

  const encodedPayload = rawValue.slice(0, dotIndex);
  const signature = rawValue.slice(dotIndex + 1);
  if (
    !BASE64URL_SEGMENT_PATTERN.test(encodedPayload) ||
    !HEX_SHA256_PATTERN.test(signature)
  ) {
    return undefined;
  }

  const expectedSignature = signCookieSegment(encodedPayload, normalizedSecret);
  if (!isSameSecret(signature, expectedSignature)) {
    return undefined;
  }

  try {
    const json = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    const result = draftCookiePayloadSchema.safeParse(parsed);
    if (!result.success) {
      return undefined;
    }

    const nowSeconds = Math.floor((options?.nowMs ?? Date.now()) / 1000);
    if (result.data.exp <= nowSeconds) {
      return undefined;
    }

    return {
      id: result.data.id,
      ...(result.data.draftKey !== undefined
        ? { draftKey: result.data.draftKey }
        : {}),
    };
  } catch {
    return undefined;
  }
}

/**
 * 下書きプレビュー開始リクエスト（GET /api/draft）を検証し、
 * シークレット照合と対象実績データの事前検証に通った場合のみ Draft Mode を有効化する。
 */
export async function handleDraftEnableRequest(
  input: DraftEnableRequestInput,
  deps: DraftEnableDependencies,
): Promise<DraftEnableResult> {
  const logError = deps.logError ?? defaultLogError;
  const formatFetchError = deps.formatFetchError ?? summarizeFetchError;

  if (!isConfiguredUrlSafeSecret(input.configuredSecret)) {
    logError({
      level: "error",
      event: "draft_secret_missing",
      message: "MICROCMS_PREVIEW_SECRET が未設定または形式不正です",
    });
    return {
      ok: false,
      status: 503,
      error: "draft_not_configured",
      message: "プレビューの設定が未完了です",
    };
  }

  if (!isValidUrlSafeSecret(input.secret, input.configuredSecret)) {
    return {
      ok: false,
      status: 401,
      error: "invalid_secret",
      message: "認証に失敗しました",
    };
  }

  if (!isValidDraftWorkId(input.id)) {
    return {
      ok: false,
      status: 400,
      error: "invalid_params",
      message: "パラメータが不正です",
    };
  }

  const parsedDraftKey = parseDraftKeyParam(input.draftKey);
  if (!parsedDraftKey.ok) {
    return {
      ok: false,
      status: 400,
      error: "invalid_params",
      message: "パラメータが不正です",
    };
  }

  let fetched: FetchDetailResult;
  try {
    fetched = await deps.fetchRawDraftWork(input.id, parsedDraftKey.value);
  } catch (error) {
    logError({
      level: "error",
      event: "draft_fetch_failed",
      contentId: input.id,
      message: formatFetchError(error),
    });
    return {
      ok: false,
      status: 502,
      error: "upstream_fetch_failed",
      message: "下書きデータの取得に失敗しました",
    };
  }

  if (!fetched.ok) {
    return {
      ok: false,
      status: 404,
      error: "not_found",
      message: "対象の実績が見つかりません",
    };
  }

  let work: Work;
  try {
    work = parseWork(fetched.content);
  } catch (error) {
    logError({
      level: "error",
      event: "draft_validation_failed",
      contentId: input.id,
      message:
        error instanceof Error
          ? error.message
          : "実績データの検証に失敗しました",
    });
    return {
      ok: false,
      status: 422,
      error: "validation_failed",
      message: "下書きデータの検証に失敗しました",
    };
  }

  if (work.id !== input.id) {
    return {
      ok: false,
      status: 422,
      error: "validation_failed",
      message: "下書きデータの検証に失敗しました",
    };
  }

  if (!hasWorkDetail(work)) {
    return {
      ok: false,
      status: 404,
      error: "detail_not_available",
      message: "個別ページのない実績です",
    };
  }

  const redirectPath = `/works/${encodeURIComponent(work.id)}`;
  const signedCookieValue = serializeDraftPreviewCookie(
    {
      id: work.id,
      draftKey: parsedDraftKey.value,
    },
    input.configuredSecret,
  );
  await deps.enableDraftMode();
  await deps.setPreviewCookie(signedCookieValue);

  return {
    ok: true,
    status: 307,
    redirectPath,
  };
}

function resolveExpectedRequestHost(
  headers: Pick<SameOriginCheckHeaders, "host" | "forwardedHost">,
): string | undefined {
  const firstForwarded = headers.forwardedHost?.split(",")[0]?.trim() ?? "";
  const candidate = firstForwarded || (headers.host?.trim() ?? "");
  if (!candidate || /[\s/\\@]/.test(candidate)) {
    return undefined;
  }
  return candidate.toLowerCase();
}

function resolveExpectedRequestProtocol(
  headers: Pick<SameOriginCheckHeaders, "forwardedProto" | "requestProtocol">,
): "https:" | "http:" | undefined {
  const firstForwardedProto =
    headers.forwardedProto?.split(",")[0]?.trim().toLowerCase() ?? "";
  if (firstForwardedProto === "https" || firstForwardedProto === "http") {
    return `${firstForwardedProto}:`;
  }

  const rawProtocol = headers.requestProtocol?.trim().toLowerCase() ?? "";
  if (rawProtocol === "https:" || rawProtocol === "http:") {
    return rawProtocol;
  }

  return undefined;
}

/**
 * 状態変更 POST（プレビュー終了）が同一オリジンから送信されたことを検証する。
 * 1. Sec-Fetch-Site が付与されている場合は "same-origin" のみ許可する
 *    （Referrer-Policy: no-referrer の限定公開ページ上から送信されて Origin: null になる場合も通過可能）
 * 2. Sec-Fetch-Site がないクライアントのみ、既定ポート（:443 / :80）を URL 正規化したうえで
 *    Origin と期待側 origin（X-Forwarded-Proto/Host または request protocol + Host）を厳密照合する
 * 3. いずれも確認できない場合は拒否する（フェイルクローズ）
 */
export function isSameOriginPostRequest(
  headers: SameOriginCheckHeaders,
): boolean {
  const secFetchSite = headers.secFetchSite?.trim().toLowerCase() ?? "";
  if (secFetchSite.length > 0) {
    return secFetchSite === "same-origin";
  }

  const rawOrigin = headers.origin?.trim() ?? "";
  if (rawOrigin.length === 0 || rawOrigin === "null") {
    return false;
  }

  const expectedHost = resolveExpectedRequestHost(headers);
  const expectedProtocol = resolveExpectedRequestProtocol(headers);
  if (!expectedHost || !expectedProtocol) {
    return false;
  }

  try {
    const parsedOrigin = new URL(rawOrigin);
    if (
      parsedOrigin.protocol !== "https:" &&
      parsedOrigin.protocol !== "http:"
    ) {
      return false;
    }
    const expectedUrl = new URL(`${expectedProtocol}//${expectedHost}`);
    if (expectedUrl.username || expectedUrl.password) {
      return false;
    }
    return parsedOrigin.origin === expectedUrl.origin;
  } catch {
    return false;
  }
}

/**
 * 下書きプレビュー終了リクエスト（POST /api/draft/exit）を検証し、
 * 同一オリジン確認後に Draft Mode と下書き Cookie を解除して固定パスへ 303 遷移させる。
 */
export async function handleDraftExitRequest(
  headers: SameOriginCheckHeaders,
  deps: DraftExitDependencies,
): Promise<DraftExitResult> {
  if (!isSameOriginPostRequest(headers)) {
    return {
      ok: false,
      status: 403,
      error: "forbidden_origin",
      message: "不正なリクエスト元です",
    };
  }

  await deps.disableDraftMode();
  await deps.clearPreviewCookie();

  return {
    ok: true,
    status: 303,
    redirectPath: DRAFT_EXIT_REDIRECT_PATH,
  };
}
