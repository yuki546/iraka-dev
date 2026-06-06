import WorkCard from "@/components/WorkCard";
import { homeWorksLimit } from "@/lib/constants";
import { getWorkList } from "@/lib/microcms";
import Link from "next/link";

export default async function Home() {
  const { contents } = await getWorkList({
    limit: homeWorksLimit,
    fields: "id,title,publishedAt,category,tech_stack,eyecatch,overview",
  });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">Hi, I&apos;m Yuki</h1>
      <h2 className="text-xl font-bold tracking-tight">Works</h2>
      <div className="flex flex-col gap-4">
        {contents.map((post) => (
          <WorkCard key={post.id} post={post} />
        ))}
      </div>
      <Link
        href="/works"
        className="text-primary hover:text-primary/80 self-end text-sm underline underline-offset-4 transition-colors"
      >
        View all works
      </Link>
    </div>
  );
}
