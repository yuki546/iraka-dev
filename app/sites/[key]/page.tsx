import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ExternalLink } from "@/components/external-link";
import { buildSiteDisplayRows, getSites } from "@/lib/sites";
import { isValidSitesPageKey } from "@/lib/sites/access";
import { getWorks } from "@/lib/works";

// canonical は出力せず、クローラーのインデックス・リンク追跡を拒否する
export const metadata: Metadata = {
  title: "担当サイト一覧",
  description: "個別にお伝えしている担当サイトの一覧ページです。",
  robots: {
    index: false,
    follow: false,
  },
};

// サイト内からの導線を置かずリクエストごとに認可判定を行うため、即時遷移検査と静的シェル検査から除外する
export const instant = false;

export default async function SitesPage({ params }: PageProps<"/sites/[key]">) {
  // 共有キャッシュやプリレンダー成果物へ限定公開データが残らないよう、必ずリクエスト接続を待機する
  await connection();

  const { key } = await params;
  if (!isValidSitesPageKey(key, process.env.SITES_PAGE_KEY)) {
    notFound();
  }

  const [sites, works] = await Promise.all([getSites(), getWorks()]);
  const rows = buildSiteDisplayRows(sites, works);

  return (
    <div className="pt-9 sm:pt-16">
      <h1 className="font-extrabold text-4xl tracking-tight">担当サイト一覧</h1>
      <p className="mt-4 mb-7 text-muted-foreground sm:mb-10">
        個別にお伝えしている担当サイト名とURLの一覧です。
        <br />
        公開ページでは、担当サイトを業種で紹介しています。
      </p>

      {rows.length === 0 ? (
        <p className="border-t py-8 text-muted-foreground text-sm">
          掲載中のサイトはありません。
        </p>
      ) : (
        <div className="max-w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              担当サイトと公開ページ表記の一覧
            </caption>
            <thead>
              <tr className="border-t border-b text-muted-foreground text-xs">
                <th scope="col" className="px-2 py-3 font-semibold sm:px-3">
                  サイト
                </th>
                <th scope="col" className="px-2 py-3 font-semibold sm:px-3">
                  公開ページでの表記
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b align-top">
                  <td className="px-2 py-3 sm:px-3">
                    {row.url ? (
                      <ExternalLink
                        href={row.url}
                        rel="noopener noreferrer"
                        referrerPolicy="no-referrer"
                      >
                        {row.name}
                      </ExternalLink>
                    ) : (
                      <span className="inline-flex min-h-11 items-center font-semibold text-foreground">
                        {row.name}
                      </span>
                    )}
                    {row.note && (
                      <p className="mt-1 text-muted-foreground text-xs">
                        {row.note}
                      </p>
                    )}
                  </td>
                  <td className="px-2 py-3 text-muted-foreground sm:px-3">
                    <span className="inline-flex min-h-11 items-center">
                      {row.publicWorkName ?? "—"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
