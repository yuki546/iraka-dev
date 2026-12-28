import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function extractCssVariables(css: string, selector: ":root" | ".dark") {
  const escaped = selector.replace(".", "\\.");
  const blockMatch = css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`));
  if (!blockMatch) {
    throw new Error(`CSS block not found for ${selector}`);
  }

  const withoutComments = blockMatch[1].replace(/\/\*[\s\S]*?\*\//g, "");
  const vars: Record<string, string> = {};
  for (const match of withoutComments.matchAll(
    /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})(?![0-9a-fA-F])/g,
  )) {
    vars[match[1]] = match[2].toLowerCase();
  }
  return vars;
}

function requireToken(tokens: Record<string, string>, name: string): string {
  const value = tokens[name];
  if (!value) {
    throw new Error(`Opaque 6-digit hex token not found: ${name}`);
  }
  return value;
}

function relativeLuminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("globals.css 配色トークンの WCAG 2.2 AA コントラスト基準", () => {
  const cssPath = path.resolve(process.cwd(), "app/globals.css");
  const css = fs.readFileSync(cssPath, "utf8");
  const light = extractCssVariables(css, ":root");
  const dark = extractCssVariables(css, ".dark");

  it.each([
    ["light", light],
    ["dark", dark],
  ] as const)(
    "%s テーマで通常文字トークン（foreground / muted-foreground / brand-ink）が背景3種に対して 4.5:1 以上を満たす",
    (_themeName, tokens) => {
      const surfaces = [
        tokens["--background"],
        tokens["--card"],
        tokens["--muted"],
      ];
      const textColors = [
        tokens["--foreground"],
        tokens["--muted-foreground"],
        tokens["--brand-ink"],
      ];

      for (const surface of surfaces) {
        for (const text of textColors) {
          expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it.each([
    ["light", light],
    ["dark", dark],
  ] as const)(
    "%s テーマで入力枠（--input）・フォーカス表示（--brand-ink）・装飾朱（--brand）が背景3種に対して 3:1 以上を満たす",
    (_themeName, tokens) => {
      const surfaces = [
        tokens["--background"],
        tokens["--card"],
        tokens["--muted"],
      ];
      const nonTextColors = [
        tokens["--input"],
        tokens["--brand-ink"],
        tokens["--brand"],
      ];

      for (const surface of surfaces) {
        for (const color of nonTextColors) {
          expect(contrastRatio(color, surface)).toBeGreaterThanOrEqual(3);
        }
      }
    },
  );

  it.each([
    ["light", light],
    ["dark", dark],
  ] as const)(
    "%s テーマでプライマリボタン hover 時（brand-ink 背景 × background 文字）が 4.5:1 以上を満たす",
    (_themeName, tokens) => {
      expect(
        contrastRatio(
          requireToken(tokens, "--background"),
          requireToken(tokens, "--brand-ink"),
        ),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([
    ["light", light],
    ["dark", dark],
  ] as const)(
    "%s テーマで事例図背景（--cover-1 / --cover-2）上の文字（--foreground）が 4.5:1 以上、図の線（--art-line）が各背景に対して 3:1 以上を満たす",
    (_themeName, tokens) => {
      const coverSurfaces = [
        requireToken(tokens, "--cover-1"),
        requireToken(tokens, "--cover-2"),
      ];
      const foreground = requireToken(tokens, "--foreground");
      for (const surface of coverSurfaces) {
        expect(contrastRatio(foreground, surface)).toBeGreaterThanOrEqual(4.5);
      }

      const artLine = requireToken(tokens, "--art-line");
      const artSurfaces = [
        requireToken(tokens, "--background"),
        requireToken(tokens, "--art-paper"),
        ...coverSurfaces,
      ];
      for (const surface of artSurfaces) {
        expect(contrastRatio(artLine, surface)).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it("8 桁の透過 HEX とコメントアウト済みトークンは抽出されない", () => {
    const parsed = extractCssVariables(
      ":root { --opaque: #1d1d19; --translucent: #1d1d1933; /* --commented: #24241f; */ }",
      ":root",
    );
    expect(parsed).toEqual({ "--opaque": "#1d1d19" });
  });
});
