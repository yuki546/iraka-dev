import Pagination from "@/components/Pagination";
import WorkCard from "@/components/WorkCard";
import { worksLimit } from "@/lib/constants";
import { getWorkList } from "@/lib/microcms";

export default async function WorksPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const currentPage = Number(page) || 1;
  const offset = (currentPage - 1) * worksLimit;

  const { contents, totalCount } = await getWorkList({
    limit: worksLimit,
    offset,
    fields: "id,title,publishedAt,category,tech_stack,eyecatch,overview",
  });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">Works</h1>
      <div className="flex flex-col gap-4">
        {contents.map((post) => (
          <WorkCard key={post.id} post={post} />
        ))}
      </div>
      <Pagination totalCount={totalCount} currentPage={currentPage} />
    </div>
  );
}
