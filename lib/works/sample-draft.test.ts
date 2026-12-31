import { describe, expect, it } from "vitest";
import sampleWorks from "@/sample-data/works.json";
import { hasWorkDetail } from "./detail";
import {
  SAMPLE_UNPUBLISHED_DRAFT_ID,
  SAMPLE_UNPUBLISHED_DRAFT_RAW,
} from "./sample-draft";
import { parseWork, parseWorks } from "./schema";

describe("SAMPLE_UNPUBLISHED_DRAFT_RAW", () => {
  it("実績スキーマと詳細表示条件を満たし、公開見本一覧（sample-data/works.json）には含まれない", () => {
    const parsed = parseWork(SAMPLE_UNPUBLISHED_DRAFT_RAW);
    expect(parsed.id).toBe(SAMPLE_UNPUBLISHED_DRAFT_ID);
    expect(hasWorkDetail(parsed)).toBe(true);

    const publishedIds = new Set(
      parseWorks(sampleWorks).map((item) => item.id),
    );
    expect(publishedIds.has(SAMPLE_UNPUBLISHED_DRAFT_ID)).toBe(false);
  });
});
