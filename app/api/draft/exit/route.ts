import { cookies, draftMode } from "next/headers";
import {
  buildExpiredDraftPreviewCookieOptions,
  DRAFT_NO_STORE_HEADERS,
  DRAFT_PREVIEW_COOKIE_NAME,
  handleDraftExitRequest,
} from "@/lib/draft";

/**
 * 下書きプレビューを終了する POST 専用エンドポイント。
 * 同一オリジン検証に通った場合のみ Draft Mode と下書き Cookie を解除し、303 で /works へ遷移する。
 */
export async function POST(request: Request) {
  const isSecureCookie = process.env.NODE_ENV !== "development";
  const requestProtocol = new URL(request.url).protocol;

  const result = await handleDraftExitRequest(
    {
      secFetchSite: request.headers.get("sec-fetch-site"),
      origin: request.headers.get("origin"),
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
      forwardedProto: request.headers.get("x-forwarded-proto"),
      requestProtocol,
    },
    {
      disableDraftMode: async () => {
        (await draftMode()).disable();
      },
      clearPreviewCookie: async () => {
        (await cookies()).set(
          DRAFT_PREVIEW_COOKIE_NAME,
          "",
          buildExpiredDraftPreviewCookieOptions(isSecureCookie),
        );
      },
    },
  );

  if (!result.ok) {
    return Response.json(
      {
        error: result.error,
        message: result.message,
      },
      {
        status: result.status,
        headers: DRAFT_NO_STORE_HEADERS,
      },
    );
  }

  return new Response(null, {
    status: result.status,
    headers: {
      ...DRAFT_NO_STORE_HEADERS,
      Location: result.redirectPath,
    },
  });
}
