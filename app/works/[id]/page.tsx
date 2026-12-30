import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { cookies, draftMode } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "@/components/external-link";
import { Phrase } from "@/components/phrase";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { buttonVariants } from "@/components/ui/button";
import { WorkBody } from "@/components/works/work-body";
import {
  DRAFT_PREVIEW_COOKIE_NAME,
  parseDraftPreviewCookie,
} from "@/lib/draft";
import { isConfiguredUrlSafeSecret } from "@/lib/secrets";
import { site } from "@/lib/site";
import {
  getDraftWorkPage,
  getWorkPage,
  getWorks,
  type WorkDetail as WorkDetailData,
} from "@/lib/works";
import { buildWorkMetadata } from "@/lib/works/metadata";
import { buildWorkStaticParams } from "@/lib/works/static-params";

// 完全な静的出力を必須にし、未知 id・一覧専用 id でもストリーミング 200 ではなく HTTP 404 を返す
export const ensureStatic = "navigation";
// 本文を Suspense の外で描画し、JavaScript が動かない環境でも読める HTML にする
export const instant = false;

export async function generateStaticParams() {
  return buildWorkStaticParams(await getWorks());
}

async function resolveWorkForRequest(id: string): Promise<{
  readonly work: WorkDetailData | undefined;
  readonly isDraftModeEnabled: boolean;
  readonly isTargetDraftPreview: boolean;
}> {
  const { isEnabled } = await draftMode();
  if (!isEnabled) {
    return {
      work: await getWorkPage(id),
      isDraftModeEnabled: false,
      isTargetDraftPreview: false,
    };
  }

  const configuredPreviewSecret = process.env.MICROCMS_PREVIEW_SECRET;
  if (isConfiguredUrlSafeSecret(configuredPreviewSecret)) {
    const rawPreviewCookie = (await cookies()).get(
      DRAFT_PREVIEW_COOKIE_NAME,
    )?.value;
    const previewTarget = parseDraftPreviewCookie(
      rawPreviewCookie,
      configuredPreviewSecret,
    );
    if (previewTarget?.id === id) {
      return {
        work: await getDraftWorkPage(id, previewTarget.draftKey),
        isDraftModeEnabled: true,
        isTargetDraftPreview: true,
      };
    }
  }

  return {
    work: await getWorkPage(id),
    isDraftModeEnabled: true,
    isTargetDraftPreview: false,
  };
}

export async function generateMetadata({
  params,
}: PageProps<"/works/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { work, isTargetDraftPreview } = await resolveWorkForRequest(id);
  if (!work) {
    notFound();
  }
  return buildWorkMetadata(work, site.description, {
    isDraftPreview: isTargetDraftPreview,
  });
}

export default async function WorkPage({ params }: PageProps<"/works/[id]">) {
  const { id } = await params;
  const { work, isDraftModeEnabled } = await resolveWorkForRequest(id);

  // Draft Mode 中は PPR シェルを経由しない動的描画となるため、Suspense に入る前に 404 を確定させる
  if (!work && isDraftModeEnabled) {
    notFound();
  }

  return (
    <article className="mx-auto min-w-0 max-w-[860px] pt-4 sm:pt-6">
      {work ? (
        <WorkDetail work={work} />
      ) : (
        // 静的プリレンダー時、境界の外で notFound() を呼ぶと 404 の HTML がヘッダーごと空になるため囲む
        <Suspense fallback={<WorkBreadcrumb />}>
          <WorkNotFound />
        </Suspense>
      )}
    </article>
  );
}

function createOccurrenceKeyTracker() {
  const counts = new Map<string, number>();
  return (baseKey: string) => {
    const next = (counts.get(baseKey) ?? 0) + 1;
    counts.set(baseKey, next);
    return `${baseKey}:${next}`;
  };
}

function WorkNotFound(): never {
  notFound();
}

function WorkDetail({ work }: { work: WorkDetailData }) {
  const nextFactKey = createOccurrenceKeyTracker();
  const nextLinkKey = createOccurrenceKeyTracker();

  return (
    <>
      <WorkBreadcrumb name={work.name} />

      <p className="mt-6 font-semibold text-brand-ink text-sm sm:mt-9">
        {work.name}
      </p>
      <h1 className="mt-2 mb-6 font-extrabold text-3xl tracking-tight">
        <Phrase>{work.headline}</Phrase>
      </h1>
      {work.lead && <p className="mt-6 sm:mt-8">{work.lead}</p>}

      {work.facts.length > 0 && (
        <dl className="mt-8 border-t text-sm">
          {work.facts.map(({ label, value }) => (
            <div
              key={nextFactKey(`${label}:${value}`)}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 border-b py-2.5 sm:grid-cols-[8rem_minmax(0,1fr)]"
            >
              <dt className="font-bold">{label}</dt>
              <dd className="min-w-0 text-muted-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {work.links.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-7">
          {work.links.map(({ label, url }) => (
            <li key={nextLinkKey(`${url}:${label}`)}>
              <ExternalLink href={url}>{label}</ExternalLink>
            </li>
          ))}
        </ul>
      )}

      <WorkBody blocks={work.body} />

      <Link
        href="/works"
        className={buttonVariants({
          variant: "link",
          size: "text",
          className: "mt-12",
        })}
      >
        実績一覧に戻る
        <ArrowRight
          className="transition-transform group-hover/button:translate-x-1"
          aria-hidden="true"
        />
      </Link>
    </>
  );
}

function WorkBreadcrumb({ name }: { name?: string }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <Link
            href="/works"
            className="inline-flex min-h-11 items-center font-semibold hover:text-brand-ink"
          >
            実績一覧
          </Link>
        </BreadcrumbItem>
        {name && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem aria-current="page">{name}</BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
