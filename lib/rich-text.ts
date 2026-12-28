import sanitizeHtml from "sanitize-html";

declare const sanitizedHtmlBrand: unique symbol;

/** `sanitizeRichText` による無害化を通過した HTML 文字列 */
export type SanitizedHtml = string & { readonly [sanitizedHtmlBrand]: true };

const INTERNAL_DUMMY_ORIGIN = "https://internal.invalid";
const VISIBLE_CHARACTER_PATTERN =
  /[^\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}]/u;

/** 空白・制御文字・不可視文字（ゼロ幅文字など）を除いた表示可能な文字が含まれるか判定する */
export function hasVisibleText(value: string): boolean {
  return VISIBLE_CHARACTER_PATTERN.test(value);
}

function hasAsciiControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/** `https://` で始まる空白・制御文字なしの妥当な URL かどうかを判定する */
export function isValidHttpsUrl(value: string): boolean {
  if (
    !value.startsWith("https://") ||
    value.startsWith("https:///") ||
    value.startsWith("https://\\") ||
    /\s/.test(value) ||
    hasAsciiControlCharacter(value)
  ) {
    return false;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/** リッチテキスト内のリンク先として許可する `href`（`https://`、`/`［`//` 等を除く］、`#` 始まり）か判定する */
function isAllowedRichTextHref(rawHref: string): boolean {
  const href = rawHref.trim();
  if (!href || hasAsciiControlCharacter(href)) {
    return false;
  }

  if (href.startsWith("https://")) {
    return isValidHttpsUrl(href);
  }

  if (href.startsWith("/")) {
    if (href.startsWith("//") || href.startsWith("/\\") || /\s/.test(href)) {
      return false;
    }
    try {
      const parsed = new URL(href, INTERNAL_DUMMY_ORIGIN);
      return parsed.origin === INTERNAL_DUMMY_ORIGIN;
    } catch {
      return false;
    }
  }

  return href.startsWith("#") && !/\s/.test(href);
}

/** microCMS のリッチエディタ（richEditorV2）から届く HTML のうち、許可リストに合致する要素・属性だけを通す */
export function sanitizeRichText(html: string): SanitizedHtml {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "a", "ul", "ol", "li", "code", "pre"],
    allowedAttributes: { a: ["href"], pre: ["tabindex"] },
    allowedSchemes: ["https"],
    allowProtocolRelative: false,
    parseStyleAttributes: false,
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href?.trim();
        const nextAttribs: sanitizeHtml.Attributes =
          href && isAllowedRichTextHref(href) ? { href } : {};
        return { tagName, attribs: nextAttribs };
      },
      pre: () => ({
        tagName: "pre",
        attribs: { tabindex: "0" },
      }),
    },
  }) as SanitizedHtml;
}

/** サニタイズ済み HTML に、タグや空白・不可視文字を除いた表示可能な文字が含まれるか判定する */
export function hasVisibleRichText(sanitizedHtml: string): boolean {
  const textOnly = sanitizeHtml(sanitizedHtml, {
    allowedTags: [],
    allowedAttributes: {},
    parseStyleAttributes: false,
  });
  return hasVisibleText(textOnly);
}
