import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 - Not Found",
};

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center">
      <p className="text-muted-foreground text-sm font-medium tracking-widest uppercase">
        404
      </p>
      <h2 className="text-2xl font-bold tracking-tight">Page Not Found</h2>
      <p className="text-muted-foreground">
        お探しのページは見つかりませんでした。
      </p>
      <Link
        href="/"
        className="text-primary hover:text-primary/80 mt-2 text-sm underline underline-offset-4 transition-colors"
      >
        ホームへ戻る
      </Link>
    </div>
  );
}
