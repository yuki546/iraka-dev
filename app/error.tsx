"use client";

import { Button } from "@/components/ui/button";

/** データ取得失敗など、ルートセグメントを描画できなかった場合のエラー境界 */
export default function ErrorPage({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="pt-9 sm:pt-16">
      <h1 className="font-extrabold text-3xl tracking-tight">
        <span className="break-keep">
          ページを表示
          <wbr />
          できませんでした
        </span>
      </h1>
      <p className="mt-4 text-muted-foreground">
        時間をおいて、もう一度お試しください。
      </p>
      <Button size="lg" className="mt-8" onClick={() => retry()}>
        もう一度読み込む
      </Button>
    </div>
  );
}
