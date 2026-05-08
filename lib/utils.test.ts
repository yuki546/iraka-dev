import { describe, it, expect } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("クラス名を結合する", () => {
    expect(cn("foo", "bar")).toBe("foo bar");
  });

  it("falsy な値を無視する", () => {
    expect(cn("foo", false && "bar", "baz")).toBe("foo baz");
  });

  it("Tailwind のクラスが競合した場合は後勝ち", () => {
    expect(cn("p-4", "p-2")).toBe("p-2");
  });
});
