import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Phrase } from "@/components/phrase";
import { buttonVariants } from "@/components/ui/button";
import { WorkCover } from "@/components/works/work-cover";
import type { FeaturedWork } from "@/lib/works";

/** トップページの「実装の事例」1 件 */
export function CaseCard({
  work,
  number,
}: {
  work: FeaturedWork;
  number: number;
}) {
  return (
    <article className="min-w-0">
      <WorkCover cover={work.cover}>
        <span className="absolute top-3 left-3.5 font-mono font-semibold text-sm sm:top-4 sm:left-6">
          {String(number).padStart(2, "0")}
        </span>
      </WorkCover>
      <p className="mt-4 font-semibold text-brand-ink text-sm sm:mt-6">
        {work.name}
      </p>
      <h3 className="mt-1 mb-2.5 font-bold text-xl sm:mt-2 sm:mb-3.5">
        <Phrase>{work.headline}</Phrase>
      </h3>
      {work.summary && <p className="text-muted-foreground">{work.summary}</p>}
      {/* partialPrefetching 下では動的ルートの URL 依存データが既定では事前取得されないため prefetch を明示する */}
      <Link
        href={`/works/${work.id}`}
        prefetch
        className={buttonVariants({
          variant: "link",
          size: "text",
          className: "mt-4",
        })}
      >
        事例を見る<span className="sr-only">：{work.name}</span>
        <ArrowRight
          className="transition-transform group-hover/button:translate-x-1"
          aria-hidden="true"
        />
      </Link>
    </article>
  );
}
