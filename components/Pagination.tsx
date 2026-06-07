import { worksLimit } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import Link from "next/link";

type Props = { totalCount: number; currentPage: number };

export default function Pagination({ totalCount, currentPage }: Props) {
  const totalPages = Math.ceil(totalCount / worksLimit);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
        <Button
          key={page}
          asChild
          variant={page === currentPage ? "default" : "outline"}
        >
          <Link
            href={`?page=${page}`}
            aria-current={page === currentPage ? "page" : undefined}
          >
            {page}
          </Link>
        </Button>
      ))}
    </div>
  );
}
