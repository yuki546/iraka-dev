import "server-only";
import type { SanitizedHtml } from "@/lib/rich-text";

/**
 * 無害化済みのリッチテキスト HTML を描画する専用コンポーネント。
 * `dangerouslySetInnerHTML` をこの 1 箇所に閉じ込め、`SanitizedHtml` 型のみを受け取る。
 */
export function RichText({ html }: { html: SanitizedHtml }) {
  return (
    <div
      className="flex min-w-0 flex-col gap-4 text-muted-foreground [&_a[href]]:text-brand-ink [&_a[href]]:underline [&_a[href]]:underline-offset-4 [&_a[href]]:hover:text-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:text-brand-ink [&_li+li]:mt-1.5 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:whitespace-pre [&_pre]:rounded-lg [&_pre]:border [&_pre]:bg-card [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-foreground [&_pre]:text-sm [&_pre]:leading-relaxed [&_pre_code]:rounded-none [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit [&_pre_code]:[font-size:inherit] [&_strong]:font-bold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ul_li]:marker:text-brand"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: SanitizedHtml は lib/rich-text.ts の許可リストで無害化済み
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
