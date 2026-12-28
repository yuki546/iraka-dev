import { cn } from "cn";
import type { ComponentProps } from "react";

/** 図に共通する線の太さ・塗り・端点のスタイル */
export function Drawing({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      className={cn("block w-full", className)}
      stroke="var(--art-line)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="var(--art-paper)"
      {...props}
    />
  );
}
