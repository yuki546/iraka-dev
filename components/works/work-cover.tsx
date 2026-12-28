import { cn } from "cn";
import type { ReactNode } from "react";
import { SearchTable } from "@/components/illustrations/search-table";
import { SiteAndCode } from "@/components/illustrations/site-and-code";
import type { WorkCoverName } from "@/lib/works/options";

const COVERS = {
  検索と表: { Drawing: SearchTable, color: "bg-cover-1" },
  サイトとコード: { Drawing: SiteAndCode, color: "bg-cover-2" },
} as const satisfies Record<
  WorkCoverName,
  { Drawing: typeof SearchTable; color: string }
>;

/** トップページの事例カードに載せる図。cover の値に応じた図と背景色を表示する */
export function WorkCover({
  cover,
  children,
}: {
  cover: WorkCoverName;
  children?: ReactNode;
}) {
  const { Drawing, color } = COVERS[cover];

  return (
    <div
      aria-hidden="true"
      className={cn("relative isolate overflow-hidden rounded-xl", color)}
    >
      <div className="bg-dots-cover absolute inset-0 -z-10 opacity-65" />
      {children}
      <Drawing />
    </div>
  );
}
