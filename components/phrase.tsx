import "server-only";
import { Fragment } from "react";
import { parseJapanesePhrases } from "@/lib/budoux";

/** 見出しなどが言葉の途中で折り返さないよう、文節の切れ目に <wbr /> を挿入する Server Component */
export function Phrase({ children }: { children: string }) {
  const segments = parseJapanesePhrases(children);

  return (
    <span className="wrap-anywhere break-keep">
      {segments.map((segment) => (
        <Fragment key={segment.offset}>
          {segment.offset > 0 && <wbr />}
          {segment.text}
        </Fragment>
      ))}
    </span>
  );
}
