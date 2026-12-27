import { describe, expect, it } from "vitest";
import { parseJapanesePhrases } from "@/lib/budoux";

describe("parseJapanesePhrases", () => {
  it("空文字列に対しては空配列を返す", () => {
    expect(parseJapanesePhrases("")).toEqual([]);
  });

  it("日本語見出しを文節分割し、連結すると元の文字列と一致し、一意な開始位置 offset を持つ", () => {
    const input = "業務実績を、キーワードと分類で探せる表にする";
    const segments = parseJapanesePhrases(input);

    expect(segments.length).toBeGreaterThan(1);
    expect(segments.map((s) => s.text).join("")).toBe(input);

    const offsets = segments.map((s) => s.offset);
    expect(offsets[0]).toBe(0);
    expect(new Set(offsets).size).toBe(segments.length);

    for (const segment of segments) {
      expect(
        input.slice(segment.offset, segment.offset + segment.text.length),
      ).toBe(segment.text);
    }
  });

  it("同一文節が複数回出現する文字列でも offset により重複しないキーを生成できる", () => {
    const input = "実装を確認し、実装を改善する";
    const segments = parseJapanesePhrases(input);
    const texts = segments.map((s) => s.text);
    const offsets = segments.map((s) => s.offset);

    expect(new Set(texts).size).toBeLessThan(segments.length);
    expect(new Set(offsets).size).toBe(segments.length);
  });
});
