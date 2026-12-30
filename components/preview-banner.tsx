import { draftMode } from "next/headers";
import { Button } from "@/components/ui/button";

/**
 * Next.js の Draft Mode が有効な間のみページ上部に表示するプレビュー通知バナー。
 * - 通常訪問時は draftMode().isEnabled が false となり何も出力せず、静的プリレンダーを妨げない
 * - ページ内の件数通知（role="status"）と競合させないため aside ランドマークとして描画する
 */
export async function PreviewBanner() {
  const { isEnabled } = await draftMode();
  if (!isEnabled) {
    return null;
  }

  return (
    <aside
      aria-label="下書きプレビュー"
      className="border-b bg-muted text-foreground"
    >
      <div className="page-width flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 text-sm">
        <p className="font-semibold">下書きプレビューモード中です</p>
        <form action="/api/draft/exit" method="POST">
          <Button type="submit" variant="outline" size="default">
            プレビューを終了
          </Button>
        </form>
      </div>
    </aside>
  );
}
