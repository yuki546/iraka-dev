import type { Metadata } from "next";
import { Suspense } from "react";
import { FilteredWorks, WorksByKind } from "@/components/works/filtered-works";
import { getWorks } from "@/lib/works";
import { toWorkRow } from "@/lib/works/rows";

export const metadata: Metadata = {
  title: "実績一覧",
  description: "Web制作会社で担当したサイトと、個人で作ったものの一覧です。",
  alternates: {
    canonical: "/works",
  },
};

export default async function WorksPage() {
  const works = (await getWorks()).map(toWorkRow);

  return (
    <div className="pt-9 sm:pt-16">
      <h1 className="font-extrabold text-4xl tracking-tight">実績一覧</h1>
      <p className="mt-4 mb-7 text-muted-foreground sm:mb-10">
        Web制作会社で担当したサイトと、個人で作ったものです。
        <br />
        担当サイトは業種で紹介しています。サイト名とURLは個別にお伝えしています。
      </p>
      {/* URL の絞り込み条件はリクエスト時まで確定しないため、初期表示は全件の一覧を見せる */}
      <Suspense fallback={<WorksByKind works={works} kind={null} isFallback />}>
        <FilteredWorks works={works} />
      </Suspense>
    </div>
  );
}
