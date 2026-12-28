import { describe, expect, it } from "vitest";
import {
  buildWorkStaticParams,
  PLACEHOLDER_WORK_ID,
} from "@/lib/works/static-params";

describe("buildWorkStaticParams", () => {
  it("headline がある実績の id だけをパラメータとして返す", () => {
    const params = buildWorkStaticParams([
      { id: "sample-a", headline: "見本見出しA" },
      { id: "sample-list-only", headline: undefined },
      { id: "sample-b", headline: "見本見出しB" },
    ]);

    expect(params).toEqual([{ id: "sample-a" }, { id: "sample-b" }]);
  });

  it("詳細対象が 0 件（全件一覧専用または空配列）のときは仮の id を 1 件返す", () => {
    expect(
      buildWorkStaticParams([
        { id: "sample-list-only-1", headline: undefined },
        { id: "sample-list-only-2", headline: undefined },
      ]),
    ).toEqual([{ id: PLACEHOLDER_WORK_ID }]);

    expect(buildWorkStaticParams([])).toEqual([{ id: PLACEHOLDER_WORK_ID }]);
  });
});
