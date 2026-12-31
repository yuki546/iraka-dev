import { cookies, draftMode } from "next/headers";
import {
  buildDraftPreviewCookieOptions,
  DRAFT_NO_STORE_HEADERS,
  DRAFT_PREVIEW_COOKIE_NAME,
  handleDraftEnableRequest,
} from "@/lib/draft";
import { fetchRawDraftWork } from "@/lib/works";

/**
 * microCMS の画面プレビュー開始リクエストを検証し、
 * 認証と対象データの事前検証に通った場合のみ Draft Mode を有効化して詳細ページへ 307 遷移する。
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const isSecureCookie = process.env.NODE_ENV !== "development";

  const result = await handleDraftEnableRequest(
    {
      secret: searchParams.get("secret"),
      id: searchParams.get("id"),
      draftKey: searchParams.get("draftKey"),
      configuredSecret: process.env.MICROCMS_PREVIEW_SECRET,
    },
    {
      fetchRawDraftWork,
      enableDraftMode: async () => {
        (await draftMode()).enable();
      },
      setPreviewCookie: async (signedCookieValue) => {
        (await cookies()).set(
          DRAFT_PREVIEW_COOKIE_NAME,
          signedCookieValue,
          buildDraftPreviewCookieOptions(isSecureCookie),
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

/**
 * Next.js による HEAD → GET 自動委譲で外部取得や Cookie 発行（副作用）が走るのを防ぐため、
 * HEAD メソッドは明示的に 405 で拒否する。
 */
export function HEAD() {
  return new Response(null, {
    status: 405,
    headers: {
      ...DRAFT_NO_STORE_HEADERS,
      Allow: "GET",
    },
  });
}
