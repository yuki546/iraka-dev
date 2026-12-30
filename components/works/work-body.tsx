import "server-only";
import { type ReactNode, Suspense } from "react";
import { Phrase } from "@/components/phrase";
import { RichText } from "@/components/rich-text";
import { SearchDemo, SearchDemoFallback } from "@/components/works/search-demo";
import type { ContentBlock } from "@/lib/works";
import type { WorkDemoName } from "@/lib/works/options";

// 同一記事内に複数の検索デモを配置した場合は、同じ URL クエリを共有する
function renderWorkDemo(demo: WorkDemoName): ReactNode {
  switch (demo) {
    case "検索デモ":
      return (
        <Suspense fallback={<SearchDemoFallback />}>
          <SearchDemo />
        </Suspense>
      );
    default: {
      const exhaustiveCheck: never = demo;
      return exhaustiveCheck;
    }
  }
}

/** 実績詳細の本文ブロック一覧（テキスト本文および埋め込みデモ）を描画する */
export function WorkBody({ blocks }: { blocks: readonly ContentBlock[] }) {
  const seenKeys = new Map<string, number>();
  const sections: ReactNode[] = [];

  for (const block of blocks) {
    switch (block.fieldId) {
      case "text": {
        const baseKey = `text:${block.heading}`;
        const occurrence = (seenKeys.get(baseKey) ?? 0) + 1;
        seenKeys.set(baseKey, occurrence);
        sections.push(
          <section key={`${baseKey}:${occurrence}`} className="min-w-0">
            <h2 className="mb-2 font-bold text-lg">
              <Phrase>{block.heading}</Phrase>
            </h2>
            <RichText html={block.body} />
          </section>,
        );
        break;
      }
      case "demo": {
        const baseKey = `demo:${block.demo}`;
        const occurrence = (seenKeys.get(baseKey) ?? 0) + 1;
        seenKeys.set(baseKey, occurrence);
        sections.push(
          <section key={`${baseKey}:${occurrence}`} className="min-w-0">
            <h2 className="mb-2 font-bold text-lg">
              <Phrase>{block.demo}</Phrase>
            </h2>
            <p className="mb-5 text-muted-foreground text-sm">
              架空のインフラ業務データ14件を使った検索・絞り込み・ページ送りの操作デモです。条件はURLに反映され、再読み込みやブラウザの「戻る／進む」にも対応します。
            </p>
            {renderWorkDemo(block.demo)}
          </section>,
        );
        break;
      }
      default: {
        const exhaustiveCheck: never = block;
        return exhaustiveCheck;
      }
    }
  }

  if (sections.length === 0) {
    return null;
  }

  return (
    <div className="mt-12 flex min-w-0 flex-col gap-10 sm:mt-16 sm:gap-12">
      {sections}
    </div>
  );
}
