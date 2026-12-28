import { describe, expect, it } from "vitest";
import {
  countWorksByKind,
  filterWorksByKind,
  toWorkRow,
} from "@/lib/works/rows";
import { parseWorks } from "@/lib/works/schema";
import sampleWorks from "@/sample-data/works.json";

describe("toWorkRow", () => {
  it("一覧の 1 行に必要な項目だけを抽出し、詳細ページの本文やメタ項目を含めない", () => {
    const works = parseWorks(sampleWorks);
    const detailRow = toWorkRow(works[0], 0);
    const listOnlyWork = works.find((work) => work.headline === undefined);
    if (!listOnlyWork) {
      throw new Error("一覧専用の見本データが見つかりません");
    }
    const listOnlyRow = toWorkRow(listOnlyWork, 4);

    expect(detailRow).toEqual({
      id: "sample-company-a",
      number: 1,
      name: "見本の会社A",
      kind: "コーポレート",
      note: "一覧検索と表組みを備えた架空のサンプル案件",
      hasPage: true,
    });
    expect(Object.keys(detailRow).sort()).toEqual([
      "hasPage",
      "id",
      "kind",
      "name",
      "note",
      "number",
    ]);

    expect(listOnlyRow.hasPage).toBe(false);
    expect(listOnlyRow.number).toBe(5);
  });

  it("note が未設定の実績では note キーを省略する", () => {
    const [work] = parseWorks([
      { id: "sample-no-note", name: "見本の案件", kind: ["サービス"] },
    ]);
    const row = toWorkRow(work, 0);

    expect(row).toEqual({
      id: "sample-no-note",
      number: 1,
      name: "見本の案件",
      kind: "サービス",
      hasPage: false,
    });
    expect("note" in row).toBe(false);
  });
});

describe("filterWorksByKind / countWorksByKind", () => {
  it("種別で絞り込んだときも元の連番を保持し、null では全件を返す", () => {
    const rows = parseWorks(sampleWorks).map(toWorkRow);

    expect(filterWorksByKind(rows, null)).toHaveLength(rows.length);

    const events = filterWorksByKind(rows, "イベント");
    expect(events).toEqual([
      {
        id: "sample-event-e",
        number: 5,
        name: "見本のイベントE",
        kind: "イベント",
        note: "一覧のみに表示する架空のイベント案件",
        hasPage: false,
      },
    ]);

    expect(countWorksByKind(rows)).toEqual({
      コーポレート: 3,
      サービス: 2,
      イベント: 1,
      個人開発: 1,
    });
  });

  it("該当が 0 件の種別でも空配列と 0 件の集計を返す", () => {
    const rows = parseWorks([
      { id: "only-corp", name: "見本の企業", kind: ["コーポレート"] },
    ]).map(toWorkRow);

    expect(filterWorksByKind(rows, "個人開発")).toEqual([]);
    expect(countWorksByKind(rows)).toEqual({
      コーポレート: 1,
      サービス: 0,
      イベント: 0,
      個人開発: 0,
    });
  });
});
