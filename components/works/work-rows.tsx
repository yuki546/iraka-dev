import { cn } from "cn";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { WorkRow } from "@/lib/works/rows";

// 狭幅は 3 段、中幅は 2 段、広幅は 1 段に並べ替える
const ROW_LAYOUT_CLASS = cn(
  "grid items-center gap-x-1.5 gap-y-1 py-4 text-sm sm:min-h-19.5 sm:gap-x-3 sm:px-1",
  "grid-cols-[24px_minmax(0,1fr)_auto] [grid-template-areas:'number_kind_more'_'._name_name'_'._note_note']",
  "sm:grid-cols-[32px_minmax(0,1fr)_120px_88px] sm:[grid-template-areas:'number_name_kind_more'_'._note_note_.']",
  "lg:grid-cols-[48px_minmax(0,1.35fr)_124px_minmax(0,1.5fr)_94px] lg:[grid-template-areas:'number_name_kind_note_more']",
);

/** 実績の一覧。詳細ページがある実績だけをリンクにする */
export function WorkRows({ works }: { works: readonly WorkRow[] }) {
  if (works.length === 0) {
    return (
      <p className="border-t py-8 text-muted-foreground text-sm">
        該当する実績はありません。
      </p>
    );
  }

  return (
    <ul className="border-t">
      {works.map((work) => (
        <li key={work.id} className="border-b">
          {work.hasPage ? (
            <Link
              href={`/works/${work.id}`}
              prefetch
              className={cn(ROW_LAYOUT_CLASS, "group hover:bg-muted")}
            >
              <WorkCells work={work} />
              <span className="flex items-center gap-1.5 justify-self-end font-semibold text-brand-ink text-xs [grid-area:more] sm:text-sm">
                くわしく
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-1 sm:size-5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ) : (
            <div className={ROW_LAYOUT_CLASS}>
              <WorkCells work={work} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function WorkCells({ work }: { work: WorkRow }) {
  return (
    <>
      <span className="font-mono text-muted-foreground text-xs [grid-area:number] sm:text-sm">
        {String(work.number).padStart(2, "0")}
      </span>
      <span className="min-w-0 font-semibold text-base [grid-area:name] sm:text-[1.0625rem]">
        {work.name}
      </span>
      <span className="text-muted-foreground text-xs [grid-area:kind]">
        {work.kind}
      </span>
      {work.note && (
        <span className="min-w-0 text-muted-foreground text-xs [grid-area:note]">
          {work.note}
        </span>
      )}
    </>
  );
}
