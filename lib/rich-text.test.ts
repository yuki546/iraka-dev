import { describe, expect, expectTypeOf, it } from "vitest";
import {
  hasVisibleRichText,
  hasVisibleText,
  isValidHttpsUrl,
  type SanitizedHtml,
  sanitizeRichText,
} from "@/lib/rich-text";

describe("sanitizeRichText", () => {
  it("許可されたタグと属性は保持し、pre にはキーボード操作用の tabindex=0 を付与する", () => {
    const html =
      '<p><strong>見本の強調</strong>と<code>inlineCode</code>と<a href="https://example.com">外部リンク</a></p><ul><li>箇条書き1</li></ul><ol><li>番号付き1</li></ol><pre><code>const a = 1;</code></pre>';
    const expected =
      '<p><strong>見本の強調</strong>と<code>inlineCode</code>と<a href="https://example.com">外部リンク</a></p><ul><li>箇条書き1</li></ul><ol><li>番号付き1</li></ol><pre tabindex="0"><code>const a = 1;</code></pre>';

    expect(sanitizeRichText(html)).toBe(expected);
    expectTypeOf(sanitizeRichText(html)).toEqualTypeOf<SanitizedHtml>();
    expectTypeOf<SanitizedHtml>().toExtend<string>();
    expectTypeOf<string>().not.toExtend<SanitizedHtml>();
  });

  it("pre に指定された任意の tabindex やイベント属性は無視して tabindex=0 に固定する", () => {
    expect(
      sanitizeRichText(
        '<pre tabindex="5" onclick="alert(1)" class="custom"><code>line</code></pre>',
      ),
    ).toBe('<pre tabindex="0"><code>line</code></pre>');
    expect(sanitizeRichText('<pre tabindex="-1"><code>line</code></pre>')).toBe(
      '<pre tabindex="0"><code>line</code></pre>',
    );
  });

  it("microCMS richEditorV2 公式の出力例（別タブリンク・ファイル名と言語つきコードブロック・段落内改行）を安全に整形する", () => {
    const newTabLink =
      '<p><a href="https://example.com/guide?tab=1&amp;ref=2" target="_blank" rel="noopener noreferrer">別タブリンク</a></p>';
    expect(sanitizeRichText(newTabLink)).toBe(
      '<p><a href="https://example.com/guide?tab=1&amp;ref=2">別タブリンク</a></p>',
    );

    const codeBlockWithMeta =
      '<div data-filename="example.ts"><pre><code class="language-typescript">const tag = "&lt;script&gt;";\n  console.log(tag);</code></pre></div>';
    expect(sanitizeRichText(codeBlockWithMeta)).toBe(
      '<pre tabindex="0"><code>const tag = "&lt;script&gt;";\n  console.log(tag);</code></pre>',
    );

    const paragraphWithBreak =
      "<p>1行目の見本テキスト<br>2行目の見本テキスト</p>";
    expect(sanitizeRichText(paragraphWithBreak)).toBe(
      "<p>1行目の見本テキスト<br />2行目の見本テキスト</p>",
    );
  });

  it("<html><body> の入れ子を剥がして内側の許可要素だけを残す", () => {
    const nested = "<html><body><p>見本の本文です。</p></body></html>";
    expect(sanitizeRichText(nested)).toBe("<p>見本の本文です。</p>");
  });

  it.each([
    ["script タグ", "<script>alert(1)</script>", ""],
    ["style タグ", "<style>body { display: none; }</style>", ""],
    ["iframe タグ", '<iframe src="https://example.com"></iframe>', ""],
    ["onerror 付き img タグ", '<img src="x" onerror="alert(1)">', ""],
    [
      "イベント属性と style / class 属性",
      '<p onclick="alert(1)" onmouseover="alert(2)" style="color:red" class="custom">見本テキスト</p>',
      "<p>見本テキスト</p>",
    ],
    [
      "a タグの href 以外の属性",
      '<a href="https://example.com" onclick="alert(1)" target="_blank" rel="noopener" class="btn" style="color:blue">リンク</a>',
      '<a href="https://example.com">リンク</a>',
    ],
  ])("%s を除去する", (_, input, expected) => {
    expect(sanitizeRichText(input)).toBe(expected);
  });

  it.each([
    [
      "https:// URL",
      "https://example.com/docs?page=1#top",
      "https://example.com/docs?page=1#top",
    ],
    [
      "前後空白つき https:// URL",
      "  https://example.com/path  ",
      "https://example.com/path",
    ],
    [
      "/ 始まりの内部パス",
      "/works/sample-company-a?from=top#overview",
      "/works/sample-company-a?from=top#overview",
    ],
    ["# 始まりのページ内アンカー", "#section-1", "#section-1"],
  ])("許可されたリンク先（%s）は href を残す", (_, href, expectedHref) => {
    expect(sanitizeRichText(`<a href="${href}">リンク</a>`)).toBe(
      `<a href="${expectedHref}">リンク</a>`,
    );
  });

  it.each([
    ["http:// スキーム", "http://example.com"],
    ["大文字 HTTPS:// スキーム", "HTTPS://example.com"],
    ["javascript: スキーム", "javascript:alert(1)"],
    ["タブ混入 javascript: スキーム", "jav&#9;ascript:alert(1)"],
    ["data: スキーム", "data:text/html,<script>alert(1)</script>"],
    ["mailto: スキーム", "mailto:sample@example.com"],
    ["プロトコル相対 //", "//evil.example.com"],
    ["/ の直後にタブを挟んだリンク", "/&#9;/evil.example.com"],
    ["/ の直後に改行を挟んだリンク", "/&#10;/evil.example.com"],
    ["/ の直後にバックスラッシュを挟んだリンク", "/\\evil.example.com"],
    ["// の無い https: 表記", "https:example.com"],
    ["スラッシュ 3 連の https:///", "https:///evil.example.com"],
    ["ホスト無しの https://", "https://"],
    ["先頭スラッシュ無しの相対パス", "works/sample-company-a"],
    ["ドット始まりの相対パス", "./works"],
    ["親ディレクトリ相対パス", "../works"],
    ["クエリのみの相対指定", "?kind=event"],
    ["空白を含むアンカー", "#sec tion"],
    ["空文字", ""],
  ])("許可外のリンク先（%s）は href 属性を除去する", (_, href) => {
    expect(sanitizeRichText(`<a href="${href}">リンク</a>`)).toBe(
      "<a>リンク</a>",
    );
  });
});

describe("hasVisibleText / hasVisibleRichText", () => {
  it("表示可能な文字がある場合は true、空タグ・空白・不可視文字のみの場合は false を返す", () => {
    expect(hasVisibleText("見本")).toBe(true);
    expect(hasVisibleText(" \u200b\u00ad\u2060\u3000 ")).toBe(false);

    expect(hasVisibleRichText("<p>見本</p>")).toBe(true);
    expect(hasVisibleRichText("<pre><code>&lt;div&gt;</code></pre>")).toBe(
      true,
    );
    expect(hasVisibleRichText("")).toBe(false);
    expect(hasVisibleRichText("<p><br /></p>")).toBe(false);
    expect(hasVisibleRichText("<p>  &nbsp;\n\t </p>")).toBe(false);
    expect(
      hasVisibleRichText(sanitizeRichText("<p>&#8203;&shy;&zwnj;&zwj;</p>")),
    ).toBe(false);
  });
});

describe("isValidHttpsUrl", () => {
  it("https:// で始まる空白・制御文字なしの妥当な URL のみ true を返す", () => {
    expect(isValidHttpsUrl("https://example.com/path?a=1#b")).toBe(true);
    expect(isValidHttpsUrl("http://example.com")).toBe(false);
    expect(isValidHttpsUrl("HTTPS://example.com")).toBe(false);
    expect(isValidHttpsUrl("https:example.com")).toBe(false);
    expect(isValidHttpsUrl("https:///example.com")).toBe(false);
    expect(isValidHttpsUrl(" https://example.com ")).toBe(false);
    expect(isValidHttpsUrl("https://ex ample.com")).toBe(false);
  });
});
