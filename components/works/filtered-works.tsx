"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type WorkKind, workKinds } from "@/lib/works/options";
import {
  countWorksByKind,
  filterWorksByKind,
  type WorkRow,
} from "@/lib/works/rows";
import { WorkRows } from "./work-rows";

const ALL_WORKS_VALUE = "all" as const;

/** 種別で絞り込める実績一覧。選んだ種別は URL（?kind=）に反映され、履歴は増やさない */
export function FilteredWorks({ works }: { works: readonly WorkRow[] }) {
  const [kind, setKind] = useQueryState(
    "kind",
    parseAsStringLiteral(workKinds).withOptions({ history: "replace" }),
  );

  return <WorksByKind works={works} kind={kind} onKindChange={setKind} />;
}

/** 絞り込み UI と一覧本体。URL の読み取り前のフォールバック表示にも兼用する */
export function WorksByKind({
  works,
  kind,
  onKindChange,
  isFallback = false,
}: {
  works: readonly WorkRow[];
  kind: WorkKind | null;
  onKindChange?: (kind: WorkKind | null) => void;
  isFallback?: boolean;
}) {
  const visible = filterWorksByKind(works, kind);
  const counts = countWorksByKind(works);

  function handleValueChange([next]: string[]) {
    if (!next) {
      return;
    }
    if (next === ALL_WORKS_VALUE) {
      onKindChange?.(null);
      return;
    }
    const matched = workKinds.find((item) => item === next);
    if (matched) {
      onKindChange?.(matched);
    }
  }

  return (
    <>
      <ToggleGroup
        aria-label="種別で絞り込む"
        disabled={isFallback}
        value={[kind ?? ALL_WORKS_VALUE]}
        onValueChange={handleValueChange}
      >
        <ToggleGroupItem value={ALL_WORKS_VALUE}>
          すべて <Count>{works.length}</Count>
        </ToggleGroupItem>
        {workKinds.map((item) => (
          <ToggleGroupItem key={item} value={item}>
            {item} <Count>{counts[item]}</Count>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p
        role={isFallback ? undefined : "status"}
        className="mt-6 mb-2 text-muted-foreground text-sm"
      >
        {visible.length}件を表示 ／ 全{works.length}件
      </p>
      <WorkRows works={visible} />
    </>
  );
}

function Count({ children }: { children: number }) {
  return <span className="font-mono font-normal text-xs">{children}</span>;
}
