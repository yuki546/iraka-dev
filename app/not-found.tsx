import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { Phrase } from "@/components/phrase";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "ページが見つかりません" };

export default function NotFound() {
  return (
    <div className="pt-9 sm:pt-16">
      <h1 className="font-extrabold text-3xl tracking-tight">
        <Phrase>ページが見つかりません</Phrase>
      </h1>
      <p className="mt-4 text-muted-foreground">
        URLが変わったか、削除された可能性があります。
      </p>
      <Link
        href="/"
        className={cn(buttonVariants({ size: "lg", className: "mt-8" }))}
      >
        トップへ戻る
      </Link>
    </div>
  );
}
