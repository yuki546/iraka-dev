import { describe, expect, it } from "vitest";
import {
  countWorksByKind,
  filterWorksByKind,
  formatHomeClientWorksSummary,
  selectHomeClientWorks,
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

describe("selectHomeClientWorks / formatHomeClientWorksSummary", () => {
  it("見本データ（担当サイト6件・個人開発1件）から元の連番を保持して6件を抽出する", () => {
    const works = parseWorks(sampleWorks);
    const result = selectHomeClientWorks(works);

    expect(result.total).toBe(6);
    expect(result.rows.map((row) => row.number)).toEqual([1, 2, 3, 5, 6, 7]);
    expect(result.rows.every((row) => row.kind !== "個人開発")).toBe(true);
    expect(formatHomeClientWorksSummary(result.total, result.rows.length)).toBe(
      "掲載している6件を紹介します。",
    );
  });

  it("担当サイトが 7 件以上のときは先頭 6 件に絞り、総件数と表示件数の文言を返す", () => {
    const works = parseWorks([
      { id: "sample-1", name: "見本1", kind: ["コーポレート"] },
      { id: "sample-personal", name: "見本個人", kind: ["個人開発"] },
      { id: "sample-2", name: "見本2", kind: ["サービス"] },
      { id: "sample-3", name: "見本3", kind: ["イベント"] },
      { id: "sample-4", name: "見本4", kind: ["コーポレート"] },
      { id: "sample-5", name: "見本5", kind: ["サービス"] },
      { id: "sample-6", name: "見本6", kind: ["コーポレート"] },
      { id: "sample-7", name: "見本7", kind: ["イベント"] },
    ]);

    const result = selectHomeClientWorks(works);

    expect(result.total).toBe(7);
    expect(result.rows).toHaveLength(6);
    expect(result.rows.map((row) => row.number)).toEqual([1, 3, 4, 5, 6, 7]);
    expect(formatHomeClientWorksSummary(result.total, result.rows.length)).toBe(
      "掲載している7件のうち、6件を紹介します。",
    );
  });

  it("担当サイトが 0 件のときは空配列を返し、案内文は undefined になる", () => {
    const works = parseWorks([
      { id: "sample-only-personal", name: "見本個人", kind: ["個人開発"] },
    ]);

    const result = selectHomeClientWorks(works);

    expect(result).toEqual({ total: 0, rows: [] });
    expect(
      formatHomeClientWorksSummary(result.total, result.rows.length),
    ).toBeUndefined();
    expect(formatHomeClientWorksSummary(0, 0)).toBeUndefined();
    expect(formatHomeClientWorksSummary(6, -1)).toBeUndefined();
    expect(formatHomeClientWorksSummary(6, 7)).toBeUndefined();
    expect(formatHomeClientWorksSummary(-1, 1)).toBeUndefined();
  });
});
