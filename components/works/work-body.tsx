import "server-only";
import type { ReactNode } from "react";
import { Phrase } from "@/components/phrase";
import { RichText } from "@/components/rich-text";
import type { ContentBlock } from "@/lib/works";

/** 実績詳細の本文ブロック一覧を描画する。demo ブロックは検索デモの実装まで表示しない */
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
      case "demo":
        break;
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
