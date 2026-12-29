import { z } from "zod";
import {
  hasVisibleRichText,
  hasVisibleText,
  isValidHttpsUrl,
  sanitizeRichText,
} from "@/lib/rich-text";
import { hasWorkDetail } from "./detail";
import {
  type WorkCoverName,
  type WorkDemoName,
  type WorkKind,
  workCovers,
  workDemos,
  workKinds,
} from "./options";
import { isLegacyWorkRedirectId } from "./redirects";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 任意項目において空欄とみなす入力（未定義・null・空文字・空配列）か判定する */
function isEmptyOptionalInput(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

/** 種別が「個人開発」以外の実績では、links 配列を検証前に空配列へ置き換える */
function replaceNonPersonalLinks(raw: unknown): unknown {
  if (!isRecord(raw) || !Array.isArray(raw.kind) || raw.kind.length !== 1) {
    return raw;
  }
  const [selectedKind] = raw.kind;
  const isNonPersonalKnownKind =
    selectedKind !== "個人開発" &&
    workKinds.some((knownKind) => knownKind === selectedKind);
  if (
    isNonPersonalKnownKind &&
    (Array.isArray(raw.links) || isEmptyOptionalInput(raw.links))
  ) {
    return { ...raw, links: [] };
  }
  return raw;
}

const WORK_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

const requiredText = z
  .string()
  .trim()
  .refine(hasVisibleText, { message: "必須項目が空です" });

const workIdSchema = requiredText
  .regex(WORK_ID_PATTERN, {
    message: "id は半角英数字・ハイフン・アンダースコアのみ使用できます",
  })
  .refine((id) => !isLegacyWorkRedirectId(id), {
    message: "旧 URL の転送元として予約されている id は使用できません",
  });

const optionalText = z.preprocess(
  (value) => (isEmptyOptionalInput(value) ? undefined : value),
  z
    .string()
    .trim()
    .transform((text) => (hasVisibleText(text) ? text : undefined))
    .optional(),
);

const listOf = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (value) => (isEmptyOptionalInput(value) ? [] : value),
    z.array(item),
  );

const kindSchema = z
  .tuple([z.enum(workKinds)])
  .transform(([selected]): WorkKind => selected);

const coverSchema = z.preprocess(
  (value) => (isEmptyOptionalInput(value) ? undefined : value),
  z
    .array(z.enum(workCovers))
    .max(1)
    .optional()
    .transform((selected): WorkCoverName | undefined => selected?.[0]),
);

const httpsUrlSchema = z
  .string()
  .trim()
  .refine(isValidHttpsUrl, {
    message: "https:// で始まる妥当な URL を指定してください",
  })
  .pipe(z.url({ protocol: /^https$/ }));

export const workFactSchema = z.object({
  fieldId: z.literal("fact"),
  label: requiredText,
  value: requiredText,
});

export const workLinkSchema = z.object({
  fieldId: z.literal("link"),
  label: requiredText,
  url: httpsUrlSchema,
});

export const workTextBlockSchema = z.object({
  fieldId: z.literal("text"),
  heading: requiredText,
  body: z.string().transform(sanitizeRichText).refine(hasVisibleRichText, {
    message: "本文に表示可能な文字がありません",
  }),
});

export const workDemoBlockSchema = z.object({
  fieldId: z.literal("demo"),
  demo: z
    .tuple([z.enum(workDemos)])
    .transform(([selected]): WorkDemoName => selected),
});

export const contentBlockSchema = z.discriminatedUnion("fieldId", [
  workTextBlockSchema,
  workDemoBlockSchema,
]);

const workObjectSchema = z.object({
  id: workIdSchema,
  name: requiredText,
  kind: kindSchema,
  note: optionalText,
  cover: coverSchema,
  headline: optionalText,
  summary: optionalText,
  lead: optionalText,
  facts: listOf(workFactSchema),
  links: listOf(workLinkSchema),
  body: listOf(contentBlockSchema),
});

/** 実績 1 件のスキーマ。種別が「個人開発」以外の場合は links を空配列に置き換える */
export const workSchema = z.preprocess(
  replaceNonPersonalLinks,
  workObjectSchema,
);

/** 実績一覧のスキーマ。id の重複も検証する */
export const worksListSchema = z.array(workSchema).superRefine((works, ctx) => {
  const seenIds = new Set<string>();
  for (const [index, work] of works.entries()) {
    if (seenIds.has(work.id)) {
      ctx.addIssue({
        code: "custom",
        path: [index, "id"],
        message: "実績の id が重複しています",
      });
    }
    seenIds.add(work.id);
  }
});

export type Work = z.infer<typeof workSchema>;
export type WorkFact = z.infer<typeof workFactSchema>;
export type WorkLink = z.infer<typeof workLinkSchema>;
export type ContentBlock = z.infer<typeof contentBlockSchema>;
export type WorkDetail = Work & { headline: string };
export type FeaturedWork = Work & { cover: WorkCoverName; headline: string };

const MAX_LOGGED_WORK_ID_LENGTH = 128;

function extractRawWorkId(rawItem: unknown): string | undefined {
  if (!isRecord(rawItem) || typeof rawItem.id !== "string") {
    return undefined;
  }
  const trimmed = rawItem.id.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_LOGGED_WORK_ID_LENGTH ||
    !WORK_ID_PATTERN.test(trimmed)
  ) {
    return undefined;
  }
  return trimmed;
}

function formatIssuePath(path: readonly PropertyKey[]): string {
  return path.length > 0 ? path.map(String).join(".") : "(root)";
}

/** 実績 1 件を検証して返す。不正な場合は実績の id と項目名を含むエラーを投げる */
export function parseWork(raw: unknown): Work {
  const result = workSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }

  const rawId = extractRawWorkId(raw);
  const target = rawId ? `id=${rawId}` : "id=(不明)";
  const details = result.error.issues.map(
    (issue) => `[${target}] ${formatIssuePath(issue.path)}: ${issue.message}`,
  );
  throw new Error(`実績データの検証に失敗しました: ${details.join("; ")}`);
}

/** 実績一覧を検証して返す。1 件でも不正があれば部分除外せず、id と項目名を含むエラーで全件止める */
export function parseWorks(raw: unknown): Work[] {
  const result = worksListSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }

  const rawList = Array.isArray(raw) ? raw : undefined;
  const details = result.error.issues.map((issue) => {
    const firstSegment = issue.path[0];
    if (typeof firstSegment === "number") {
      const rawId = extractRawWorkId(rawList?.[firstSegment]);
      const target = rawId ? `id=${rawId}` : `index=${firstSegment}`;
      const fieldPath = formatIssuePath(issue.path.slice(1));
      return `[${target}] ${fieldPath}: ${issue.message}`;
    }
    return `[(root)] ${formatIssuePath(issue.path)}: ${issue.message}`;
  });

  throw new Error(`実績データの検証に失敗しました: ${details.join("; ")}`);
}

export { hasWorkDetail };

/** 詳細ページを持つ実績（headline が設定されている実績）を id で検索する */
export function findWorkDetail(
  works: readonly Work[],
  id: string,
): WorkDetail | undefined {
  const work = works.find((item) => item.id === id);
  return work && hasWorkDetail(work) ? work : undefined;
}

/** トップページの「実装の事例」に並べる実績（cover と headline が両方そろった実績）を抽出する */
export function selectFeaturedWorks(works: readonly Work[]): FeaturedWork[] {
  return works.filter(
    (work): work is FeaturedWork =>
      work.cover !== undefined && hasWorkDetail(work),
  );
}
