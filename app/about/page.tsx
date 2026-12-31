import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Phrase } from "@/components/phrase";
import { Section } from "@/components/section";
import { Signature } from "@/components/signature";
import { SkillList } from "@/components/skill-list";
import { buttonVariants } from "@/components/ui/button";
import { career } from "@/lib/profile";
import { getWorkPage } from "@/lib/works";

const THIS_SITE_WORK_ID = "this-site";

export const metadata: Metadata = {
  title: "プロフィール",
  description: "経歴と、使ってきた技術です。",
  alternates: {
    canonical: "/about",
  },
};

export default async function AboutPage() {
  const thisSiteWork = await getWorkPage(THIS_SITE_WORK_ID);
  return (
    <div className="mx-auto max-w-[860px] pt-9 sm:pt-16">
      <h1 className="mb-5 font-extrabold text-4xl tracking-tight">
        プロフィール
      </h1>
      <Signature />

      <Section title="経歴">
        <dl className="flex flex-col gap-8">
          {career.map(({ period, title, detail }) => (
            <div
              key={period}
              className="grid gap-1 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-6 lg:grid-cols-[268px_minmax(0,1fr)]"
            >
              <dt className="font-semibold text-muted-foreground text-sm sm:text-md">
                <Phrase>{period}</Phrase>
              </dt>
              <dd className="min-w-0">
                <h3 className="font-bold text-lg">
                  <Phrase>{title}</Phrase>
                </h3>
                {detail && (
                  <p className="mt-1.5 text-muted-foreground">{detail}</p>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="使ってきた技術">
        <SkillList />
      </Section>

      <Section title="このサイトについて">
        <p>
          Next.js、TypeScript、Tailwind
          CSS、shadcn/ui、microCMSで作り、Vercelで公開しています。実装にはAIを使い、差分を読んで直しながら仕上げています。
        </p>
        {thisSiteWork && (
          <Link
            href={`/works/${thisSiteWork.id}`}
            prefetch
            className={buttonVariants({
              variant: "link",
              size: "text",
              className: "mt-4",
            })}
          >
            このサイトの制作について
            <ArrowRight
              className="transition-transform group-hover/button:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        )}
      </Section>
    </div>
  );
}
