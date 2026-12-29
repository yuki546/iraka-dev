import { cn } from "cn";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CaseCard } from "@/components/home/case-card";
import { LayerStack } from "@/components/home/layer-stack";
import { SharedParts } from "@/components/illustrations/shared-parts";
import { Phrase } from "@/components/phrase";
import { Section } from "@/components/section";
import { Signature } from "@/components/signature";
import { SkillList } from "@/components/skill-list";
import { buttonVariants } from "@/components/ui/button";
import { WorkRows } from "@/components/works/work-rows";
import { getFeaturedWorks, getWorks } from "@/lib/works";
import {
  formatHomeClientWorksSummary,
  selectHomeClientWorks,
} from "@/lib/works/rows";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const [featuredWorks, works] = await Promise.all([
    getFeaturedWorks(),
    getWorks(),
  ]);
  const clientWorks = selectHomeClientWorks(works);
  const clientWorksSummary = formatHomeClientWorksSummary(
    clientWorks.total,
    clientWorks.rows.length,
  );

  return (
    <>
      <SharedParts />

      <section className="grid items-center gap-y-5 pt-10 md:grid-cols-2 md:pt-12 lg:min-h-[570px] lg:grid-cols-[48%_52%] lg:pt-9 lg:pb-4">
        <div className="min-w-0">
          <Signature />
          <h1 className="my-4 -ml-[0.045em] font-black text-[min(13vw,clamp(2.25rem,10.5vw,3.5rem))] leading-[1.28] tracking-[-0.045em] md:my-5 md:text-[clamp(2.375rem,4.9vw,3.5rem)] lg:text-[min(80px,clamp(2.75rem,5.25vw,4.3rem))]">
            デザインを、
            <br />
            動くサイトに<span className="text-brand">。</span>
          </h1>
          <p className="max-w-[30em] md:text-sm lg:text-base lg:leading-loose">
            <Phrase>
              Web制作会社に4年3ヶ月勤務し、デザインをもとにしたコーディング、WordPressへの組み込み、PHPの改修、サーバー設定、公開・更新を担当しました。
            </Phrase>
          </p>
          <Link
            href="/works"
            className={cn(
              buttonVariants({
                size: "lg",
                className: "mt-6 lg:mt-8",
              }),
            )}
          >
            実績を見る
            <ArrowRight
              className="transition-transform group-hover/button:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
        <LayerStack />
      </section>

      {featuredWorks.length > 0 && (
        <Section title="実装の事例">
          <div className="grid gap-11 sm:grid-cols-2 sm:gap-7 lg:gap-10">
            {featuredWorks.map((work, index) => (
              <CaseCard key={work.id} work={work} number={index + 1} />
            ))}
          </div>
        </Section>
      )}

      {clientWorksSummary && (
        <Section
          title="担当したサイト"
          action={
            <Link
              href="/works"
              className={buttonVariants({ variant: "link", size: "text" })}
            >
              一覧を見る
              <ArrowRight
                className="transition-transform group-hover/button:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          }
        >
          <p className="mb-4 text-muted-foreground">{clientWorksSummary}</p>
          <WorkRows works={clientWorks.rows} />
        </Section>
      )}

      <Section title="使ってきた技術">
        <p className="mb-8 text-muted-foreground">
          現在はNext.jsとTypeScriptを学びながら、このサイトも作っています。
        </p>
        <SkillList />
      </Section>
    </>
  );
}
