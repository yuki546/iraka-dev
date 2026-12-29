import { revalidateTag } from "next/cache";
import { handleRevalidateRequest } from "@/lib/revalidate";
import { fetchRawWorks } from "@/lib/works";

/**
 * microCMS からの Webhook を受け取り、署名検証と最新データの事前検証に通った場合のみ
 * 実績キャッシュを即時再検証する。
 */
export async function POST(request: Request) {
  const rawBody = new Uint8Array(await request.arrayBuffer());
  const result = await handleRevalidateRequest(
    {
      rawBody,
      signature: request.headers.get("x-microcms-signature"),
      secret: process.env.MICROCMS_WEBHOOK_SECRET,
    },
    {
      fetchRawWorks,
      revalidateWorks: (tag) => revalidateTag(tag, { expire: 0 }),
    },
  );

  return Response.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
