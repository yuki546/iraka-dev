import { z } from "zod";
import { hasVisibleText, isValidHttpsUrl } from "@/lib/rich-text";

const SITE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const MAX_LOGGED_SITE_ID_LENGTH = 128;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEmptyOptionalInput(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
  );
}

const requiredSafeText = z
  .string({ error: "文字列を指定してください" })
  .trim()
  .refine(hasVisibleText, { message: "必須項目が空です" });

const siteIdSchema = requiredSafeText
  .max(MAX_LOGGED_SITE_ID_LENGTH, {
    message: "id は 128 文字以内で指定してください",
  })
  .regex(SITE_ID_PATTERN, {
    message: "id は半角英数字・ハイフン・アンダースコアのみ使用できます",
  });

const optionalSafeText = z.preprocess(
  (value) => (isEmptyOptionalInput(value) ? undefined : value),
  z
    .string({ error: "文字列を指定してください" })
    .trim()
    .refine(hasVisibleText, { message: "表示可能な文字を含めてください" })
    .optional(),
);

const optionalHttpsUrlSchema = z.preprocess(
  (value) => (isEmptyOptionalInput(value) ? undefined : value),
  z
    .string({ error: "https:// で始まる妥当な URL を指定してください" })
    .trim()
    .refine(isValidHttpsUrl, {
      message: "https:// で始まる妥当な URL を指定してください",
    })
    .optional(),
);

const optionalWorkReferenceSchema = z.preprocess(
  (value) =>
    value === undefined || value === null || value === "" ? undefined : value,
  z
    .object(
      {
        id: siteIdSchema,
      },
      { error: "参照実績はオブジェクト形式で指定してください" },
    )
    .optional(),
);

const siteObjectSchema = z
  .object(
    {
      id: siteIdSchema,
      name: requiredSafeText,
      url: optionalHttpsUrlSchema,
      note: optionalSafeText,
      work: optionalWorkReferenceSchema,
    },
    { error: "サイト項目はオブジェクト形式で指定してください" },
  )
  .transform(({ id, name, url, note, work }) => ({
    id,
    name,
    ...(url !== undefined ? { url } : {}),
    ...(note !== undefined ? { note } : {}),
    ...(work !== undefined ? { workId: work.id } : {}),
  }));

export const siteSchema = siteObjectSchema;

export const sitesListSchema = z
  .array(siteSchema, {
    error: "サイト一覧は配列形式で指定してください",
  })
  .superRefine((sites, ctx) => {
    const seenIds = new Set<string>();
    for (const [index, item] of sites.entries()) {
      if (seenIds.has(item.id)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "id"],
          message: "サイトの id が重複しています",
        });
      }
      seenIds.add(item.id);
    }
  });

export type SiteItem = z.infer<typeof siteSchema>;

export interface SiteDisplayRow {
  readonly id: string;
  readonly name: string;
  readonly url?: string;
  readonly note?: string;
  readonly publicWorkName?: string;
}

function extractRawSiteId(rawItem: unknown): string | undefined {
  if (!isRecord(rawItem) || typeof rawItem.id !== "string") {
    return undefined;
  }
  const trimmed = rawItem.id.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_LOGGED_SITE_ID_LENGTH ||
    !SITE_ID_PATTERN.test(trimmed)
  ) {
    return undefined;
  }
  return trimmed;
}

function formatIssuePath(path: readonly PropertyKey[]): string {
  return path.length > 0 ? path.map(String).join(".") : "(root)";
}

/**
 * 限定公開ページのサイト一覧データを検証して返す。
 * エラーメッセージやログへ実名・URL などの入力値が一切混入しないよう、
 * 安全な id（または index）とフィールド名・固定文言のみを出力する。
 */
export function parseSites(raw: unknown): SiteItem[] {
  const result = sitesListSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }

  const rawList = Array.isArray(raw) ? raw : undefined;
  const details = result.error.issues.map((issue) => {
    const firstSegment = issue.path[0];
    if (typeof firstSegment === "number") {
      const rawId = extractRawSiteId(rawList?.[firstSegment]);
      const target = rawId ? `id=${rawId}` : `index=${firstSegment}`;
      const fieldPath = formatIssuePath(issue.path.slice(1));
      return `[${target}] ${fieldPath}: ${issue.message}`;
    }
    return `[(root)] ${formatIssuePath(issue.path)}: ${issue.message}`;
  });

  throw new Error(
    `限定公開サイトデータの検証に失敗しました: ${details.join("; ")}`,
  );
}

/**
 * 検証済みのサイト一覧と公開実績一覧を突合し、表示用の行データを組み立てる。
 */
export function buildSiteDisplayRows(
  sites: readonly SiteItem[],
  works: readonly { readonly id: string; readonly name: string }[],
): SiteDisplayRow[] {
  const workNameById = new Map(works.map((work) => [work.id, work.name]));

  return sites.map((item) => {
    const publicWorkName =
      item.workId !== undefined ? workNameById.get(item.workId) : undefined;
    return {
      id: item.id,
      name: item.name,
      ...(item.url !== undefined ? { url: item.url } : {}),
      ...(item.note !== undefined ? { note: item.note } : {}),
      ...(publicWorkName !== undefined ? { publicWorkName } : {}),
    };
  });
}
