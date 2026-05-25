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
    <div>
      <Link href={`/works/${post.id}`}>
        <div>
          <Tag />
          {post.tech_stack?.map((tech) => (
            <span key={tech}>{tech}</span>
          ))}
        </div>
        <div></div>
        <h3>{post.title}</h3>
        <div>
          <div>
            <Calendar />
            <span>{formatDate(post.publishedAt)}</span>
          </div>
          <span>-</span>
          <div>
            <span>
              <Layers />
              {post.category?.map((category) => (
                <span key={category.id}>{category.name}</span>
              ))}
            </span>
          </div>
        </div>
        <div>
          <div>
            {post.eyecatch?.url && (
              <figure>
                <div>
                  <Image
                    src={post.eyecatch.url}
                    alt={post.eyecatch.alt || ""}
                    width={post.eyecatch.width}
                    height={post.eyecatch.height}
                  />
                </div>
              </figure>
            )}
            <p>{post.overview}</p>
          </div>
        </div>
      </Link>
    </div>
  );
}
