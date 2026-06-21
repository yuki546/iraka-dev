"use client";

import { Button } from "@/components/ui/button";
import { useEffect } from "react";

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    // 本番では監視サービスへ送る想定。今はコンソールに出すだけ
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center">
      <p className="text-muted-foreground text-sm font-medium tracking-widest uppercase">
        Error
      </p>
      <h2 className="text-2xl font-bold tracking-tight">
        エラーが発生しました
      </h2>
      <p className="text-muted-foreground">
        コンテンツの読み込みに失敗しました。時間をおいて再度お試しください。
      </p>
      <Button onClick={() => unstable_retry()} className="mt-2">
        再読み込み
      </Button>
    </div>
  );
}
