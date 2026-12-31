import { cn } from "cn";
import { ArrowUpRight } from "lucide-react";
import type { ComponentProps } from "react";

/** 外部サイトへのリンク（右上矢印アイコン付き・タップ領域 44px 以上） */
export function ExternalLink({
  className,
  children,
  ...props
}: ComponentProps<"a">) {
  return (
    <a
      className={cn(
        "inline-flex min-h-11 items-center gap-0.5 font-semibold hover:text-brand-ink sm:gap-1",
        className,
      )}
      {...props}
    >
      {children}
      <ArrowUpRight className="size-3 sm:size-4" aria-hidden="true" />
    </a>
  );
}
