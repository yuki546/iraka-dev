import { formatDate } from "@/lib/date";
import { WorkArticle } from "@/lib/microcms";
import { Calendar, Layers, Tag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

type Props = {
  post: Pick<
    WorkArticle,
    | "id"
    | "title"
    | "publishedAt"
    | "category"
    | "tech_stack"
    | "eyecatch"
    | "overview"
  >;
};

export default function WorkCard({ post }: Props) {
  return (
    <Link
      href={`/works/${post.id}`}
      className="group from-card to-muted hover:ring-primary/50 relative flex flex-col gap-2 overflow-hidden rounded-md bg-linear-to-r p-5 shadow-md transition-all duration-200 ease-in-out hover:ring-1"
    >
      <div className="absolute right-4 bottom-4 z-1 flex flex-wrap items-center justify-end gap-2 opacity-0 transition duration-300 ease-in-out group-hover:opacity-100">
        <Tag className="h-4 w-4" />
        {post.tech_stack?.map((tech) => (
          <span
            key={tech}
            className="text-primary-foreground bg-primary rounded-full px-1.5 py-0.5 text-sm"
          >
            {tech}
          </span>
        ))}
      </div>
      <div className="group-hover:from-muted absolute right-0 bottom-0 h-20 w-full opacity-0 transition duration-300 ease-in-out group-hover:bg-linear-to-t group-hover:to-transparent group-hover:opacity-100"></div>
      <h3 className="text-primary font-bold tracking-wide">{post.title}</h3>
      <div className="flex flex-col items-center gap-2 sm:flex-row">
        <div className="flex w-full items-center justify-start gap-2 sm:w-fit">
          <Calendar className="h-4 w-4" />
          <span className="whitespace-nowrap opacity-50">
            {formatDate(post.publishedAt)}
          </span>
        </div>
        <span className="hidden opacity-50 sm:block">-</span>
        <div className="flex w-full items-center justify-start gap-3 sm:w-fit">
          <span className="text-muted-foreground flex items-center gap-2">
            <Layers className="h-4 w-4" />
            {post.category?.map((category) => (
              <span key={category.id} className="text-sm">
                {category.name}
              </span>
            ))}
          </span>
        </div>
      </div>
      <div className="flex">
        <div className="text-foreground/70 line-clamp-2 overflow-ellipsis">
          {post.eyecatch?.url && (
            <figure className="group relative mx-auto w-fit py-1">
              <div className="relative overflow-clip rounded-md">
                <Image
                  src={post.eyecatch.url}
                  alt={post.eyecatch.alt || ""}
                  width={post.eyecatch.width}
                  height={post.eyecatch.height}
                  className="rounded-md opacity-100"
                />
              </div>
            </figure>
          )}
          <p>{post.overview}</p>
        </div>
      </div>
    </Link>
  );
}
