import { formatDate } from "@/lib/date";
import { formatRichText } from "@/lib/markdown";
import { isMicroCMSNotFound, getWorkDetail, getWorkList } from "@/lib/microcms";
import { Calendar, Layers, Tag } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import "highlight.js/styles/github-dark.css";

export async function generateStaticParams() {
  const { contents } = await getWorkList({ fields: "id" });
  return contents.map((work) => ({ id: work.id }));
}

export default async function WorkDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const work = await getWorkDetail(id).catch((e) => {
    // 存在しない記事 → 404ページ
    if (isMicroCMSNotFound(e)) notFound();
    // それ以外（サーバ障害・通信エラー）はそのまま投げて error.tsx に任せる
    throw e;
  });
  const content = formatRichText(work.content);

  return (
    <article className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">{work.title}</h1>

      <div className="flex flex-col items-center gap-2 sm:flex-row">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          <span className="opacity-50">{formatDate(work.publishedAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4" />
          {work.category?.map((c) => (
            <span key={c.id}>{c.name}</span>
          ))}
        </div>
      </div>

      {work.eyecatch?.url && (
        <Image
          src={work.eyecatch.url}
          alt={work.eyecatch.alt || ""}
          width={work.eyecatch.width}
          height={work.eyecatch.height}
          className="rounded-md"
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Tag className="h-4 w-4" />
        {work.tech_stack?.map((tech) => (
          <span
            key={tech}
            className="bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-sm"
          >
            {tech}
          </span>
        ))}
      </div>

      {work.links && work.links.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {work.links.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:text-primary/80 text-sm underline underline-offset-4 transition-colors"
            >
              {link.name}
            </a>
          ))}
        </div>
      )}

      <div dangerouslySetInnerHTML={{ __html: content }} />
    </article>
  );
}
