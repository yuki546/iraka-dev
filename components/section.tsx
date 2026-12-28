import { cn } from "cn";
import type { ReactNode } from "react";

/** 見出し付きのセクション区切り。action には見出し右端のリンク等を渡す */
export function Section({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("mt-14 border-t pt-7 sm:mt-22 sm:pt-12", className)}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 sm:mb-7">
        <SectionTitle>{title}</SectionTitle>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2.5 font-extrabold text-2xl tracking-tight before:ml-0.5 before:h-[0.85em] before:w-1.5 before:shrink-0 before:-skew-x-14 before:bg-brand sm:gap-4 sm:before:w-2">
      {children}
    </h2>
  );
}
