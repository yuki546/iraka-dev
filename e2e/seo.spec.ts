import { expect, type Page, test } from "@playwright/test";
import { site } from "@/lib/site";
import {
  NOT_FOUND_STATUS_ROUTES,
  VALID_ROUTES,
  waitForPageReady,
} from "./helpers";

const EXPECTED_SITE_ORIGIN = new URL(site.url).origin;
const EXPECTED_OG_ALT =
  "デザインを、動くサイトに。 Yuki マークアップエンジニア";

const EXPECTED_PAGE_SEO_BY_ROUTE: Readonly<
  Record<
    string,
    {
      readonly title: string;
      readonly description: string;
      readonly canonical: string;
    }
  >
> = {
  "/": {
    title: `${site.title} – ${site.name}`,
    description: site.description,
    canonical: site.url,
  },
  "/about": {
    title: `プロフィール – ${site.name}`,
    description: "経歴と、使ってきた技術です。",
    canonical: `${site.url}/about`,
  },
  "/works": {
    title: `実績一覧 – ${site.name}`,
    description: "Web制作会社で担当したサイトと、個人で作ったものの一覧です。",
    canonical: `${site.url}/works`,
  },
  "/works/sample-company-a": {
    title: `架空の見本データA：条件絞り込みと一覧表の構成例（見本の会社A） – ${site.name}`,
    description:
      "架空の見本会社A向けに作成したサンプル事例です。条件による絞り込みと表形式の一覧表示を確認するためのダミーテキストを収録しています。",
    canonical: `${site.url}/works/sample-company-a`,
  },
  "/works/sample-company-b": {
    title: `架空の見本データB：テンプレート構成とコードブロックの表示例（見本の会社B） – ${site.name}`,
    description:
      "架空の見本会社B向けに作成したサンプル事例です。リッチテキスト内のコードブロックや見出し構成を確認するためのダミーテキストです。",
    canonical: `${site.url}/works/sample-company-b`,
  },
  "/works/sample-service-c": {
    title: `架空の見本データC：サービス紹介ページの構成例（見本のサービスC） – ${site.name}`,
    description: "架空の見本サービスCに関するサンプル説明文です。",
    canonical: `${site.url}/works/sample-service-c`,
  },
  "/works/sample-personal-tool-d": {
    title: `架空の見本データD：個人開発ツールの公開リンク表示例（見本の個人開発ツールD） – ${site.name}`,
    description:
      "架空の個人開発ツールDを紹介する見本データです。外部リンク配列の表示検証に使用します。",
    canonical: `${site.url}/works/sample-personal-tool-d`,
  },
};

const BOT_USER_AGENTS = [
  {
    name: "Normal",
    value:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Safari/537.36",
  },
  {
    name: "Bingbot",
    value:
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36",
  },
  {
    name: "Twitterbot",
    value: "Twitterbot/1.0",
  },
] as const;

interface ParsedHeadSnapshot {
  readonly titles: string[];
  readonly descriptions: string[];
  readonly canonicals: string[];
  readonly robots: string[];
  readonly ogType: string[];
  readonly ogSiteName: string[];
  readonly ogLocale: string[];
  readonly ogTitle: string[];
  readonly ogDescription: string[];
  readonly ogImage: string[];
  readonly ogImageAlt: string[];
  readonly ogImageType: string[];
  readonly ogImageWidth: string[];
  readonly ogImageHeight: string[];
  readonly ogUrl: string[];
  readonly twitterCard: string[];
  readonly twitterTitle: string[];
  readonly twitterDescription: string[];
  readonly twitterImage: string[];
  readonly twitterImageAlt: string[];
  readonly appleIcons: {
    readonly href: string | null;
    readonly sizes: string | null;
    readonly type: string | null;
  }[];
}

/**
 * 生 HTML 文字列をブラウザ側 DOMParser（スクリプト非実行）で解析し、
 * <head> 要素配下のメタデータタグのみを個数込みで抽出する。
 */
async function parseRawHead(
  page: Page,
  html: string,
): Promise<ParsedHeadSnapshot> {
  return page.evaluate((rawHtml: string) => {
    const doc = new DOMParser().parseFromString(rawHtml, "text/html");
    const head = doc.head;
    const readMeta = (selector: string) =>
      Array.from(head.querySelectorAll(selector)).map(
        (el) => el.getAttribute("content") ?? "",
      );

    return {
      titles: Array.from(head.querySelectorAll("title")).map(
        (el) => el.textContent ?? "",
      ),
      descriptions: readMeta('meta[name="description"]'),
      canonicals: Array.from(
        head.querySelectorAll('link[rel="canonical"]'),
      ).map((el) => el.getAttribute("href") ?? ""),
      robots: readMeta('meta[name="robots"]'),
      ogType: readMeta('meta[property="og:type"]'),
      ogSiteName: readMeta('meta[property="og:site_name"]'),
      ogLocale: readMeta('meta[property="og:locale"]'),
      ogTitle: readMeta('meta[property="og:title"]'),
      ogDescription: readMeta('meta[property="og:description"]'),
      ogImage: readMeta('meta[property="og:image"]'),
      ogImageAlt: readMeta('meta[property="og:image:alt"]'),
      ogImageType: readMeta('meta[property="og:image:type"]'),
      ogImageWidth: readMeta('meta[property="og:image:width"]'),
      ogImageHeight: readMeta('meta[property="og:image:height"]'),
      ogUrl: readMeta('meta[property="og:url"]'),
      twitterCard: readMeta('meta[name="twitter:card"]'),
      twitterTitle: readMeta('meta[name="twitter:title"]'),
      twitterDescription: readMeta('meta[name="twitter:description"]'),
      twitterImage: readMeta('meta[name="twitter:image"]'),
      twitterImageAlt: readMeta('meta[name="twitter:image:alt"]'),
      appleIcons: Array.from(
        head.querySelectorAll('link[rel="apple-touch-icon"]'),
      ).map((el) => ({
        href: el.getAttribute("href"),
        sizes: el.getAttribute("sizes"),
        type: el.getAttribute("type"),
      })),
    };
  }, html);
}

function readPngDimensions(buffer: Buffer): { width: number; height: number } {
  const pngSignature = "89504e470d0a1a0a";
  expect(buffer.subarray(0, 8).toString("hex")).toBe(pngSignature);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function expectValidOgImageUrl(rawUrl: string, label: string): URL {
  const parsed = new URL(rawUrl);
  expect(parsed.origin, `${label} origin`).toBe(EXPECTED_SITE_ORIGIN);
  expect(parsed.pathname, `${label} pathname`).toBe("/opengraph-image.png");
  return parsed;
}

test.describe("SEO・メタデータ・OGP・sitemap・robots", () => {
  test("全有効ページの生 HTML と DOM に canonical・OGP・X カードが正しく出力される", async ({
    page,
    request,
    baseURL,
  }) => {
    const localOrigin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;

    for (const route of VALID_ROUTES) {
      const expectedSeo = EXPECTED_PAGE_SEO_BY_ROUTE[route];
      expect(expectedSeo, `${route} expected SEO`).toBeTruthy();

      // JavaScript を実行しないクローラー向けに、生 HTML の <head> 内タグを DOMParser で厳密検証する
      const rawResponse = await request.get(route, { maxRedirects: 0 });
      expect(rawResponse.status(), `${route} raw status`).toBe(200);
      const rawHead = await parseRawHead(page, await rawResponse.text());

      expect(rawHead.titles, `${route} raw <title>`).toEqual([
        expectedSeo.title,
      ]);
      const rawTitle = expectedSeo.title;

      expect(rawHead.descriptions, `${route} raw description`).toEqual([
        expectedSeo.description,
      ]);
      const rawDescription = expectedSeo.description;

      expect(rawHead.canonicals, `${route} raw canonical`).toEqual([
        expectedSeo.canonical,
      ]);
      expect(rawHead.ogType, `${route} raw og:type`).toEqual(["website"]);
      expect(rawHead.ogSiteName, `${route} raw og:site_name`).toEqual([
        site.name,
      ]);
      expect(rawHead.ogLocale, `${route} raw og:locale`).toEqual(["ja_JP"]);
      expect(rawHead.ogTitle, `${route} raw og:title`).toEqual([rawTitle]);
      expect(rawHead.ogDescription, `${route} raw og:description`).toEqual([
        rawDescription,
      ]);
      expect(rawHead.ogImage, `${route} raw og:image count`).toHaveLength(1);
      expectValidOgImageUrl(rawHead.ogImage[0] ?? "", `${route} raw og:image`);
      expect(rawHead.ogImageAlt, `${route} raw og:image:alt`).toEqual([
        EXPECTED_OG_ALT,
      ]);
      expect(rawHead.ogImageType, `${route} raw og:image:type`).toEqual([
        "image/png",
      ]);
      expect(rawHead.ogImageWidth, `${route} raw og:image:width`).toEqual([
        "1200",
      ]);
      expect(rawHead.ogImageHeight, `${route} raw og:image:height`).toEqual([
        "630",
      ]);
      expect(rawHead.ogUrl, `${route} raw og:url は省略`).toEqual([]);

      expect(rawHead.twitterCard, `${route} raw twitter:card`).toEqual([
        "summary_large_image",
      ]);
      expect(rawHead.twitterTitle, `${route} raw twitter:title`).toEqual([
        rawTitle,
      ]);
      expect(
        rawHead.twitterDescription,
        `${route} raw twitter:description`,
      ).toEqual([rawDescription]);
      expect(rawHead.twitterImage, `${route} raw twitter:image`).toEqual(
        rawHead.ogImage,
      );
      expect(rawHead.twitterImageAlt, `${route} raw twitter:image:alt`).toEqual(
        [EXPECTED_OG_ALT],
      );

      expect(
        rawHead.robots.some((content) => content.includes("noindex")),
        `${route} raw noindex なし`,
      ).toBe(false);

      expect(
        rawHead.appleIcons,
        `${route} raw apple-touch-icon count`,
      ).toHaveLength(1);
      const rawAppleIcon = rawHead.appleIcons[0];
      expect(rawAppleIcon?.sizes, `${route} raw apple-icon sizes`).toBe(
        "180x180",
      );
      expect(rawAppleIcon?.type, `${route} raw apple-icon type`).toBe(
        "image/png",
      );
      const rawAppleIconUrl = new URL(rawAppleIcon?.href ?? "", localOrigin);
      expect(rawAppleIconUrl.origin, `${route} raw apple-icon origin`).toBe(
        localOrigin,
      );
      expect(rawAppleIconUrl.pathname, `${route} raw apple-icon pathname`).toBe(
        "/apple-icon.png",
      );

      // ブラウザ上の DOM でも title・description と OGP / X カードの整合を確認する
      const pageResponse = await page.goto(route);
      expect(pageResponse?.status(), `${route} page status`).toBe(200);
      await waitForPageReady(page, route);

      const title = await page.title();
      const description = await page
        .locator('head meta[name="description"]')
        .getAttribute("content");
      expect(title, `${route} DOM title matches raw`).toBe(rawTitle);
      expect(description, `${route} DOM description matches raw`).toBe(
        rawDescription,
      );

      await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
        "href",
        expectedSeo.canonical,
      );
      await expect(
        page.locator('head meta[property="og:title"]'),
      ).toHaveAttribute("content", title);
      await expect(
        page.locator('head meta[property="og:description"]'),
      ).toHaveAttribute("content", description ?? "");

      const domOgImage = await page
        .locator('head meta[property="og:image"]')
        .getAttribute("content");
      const domTwitterImage = await page
        .locator('head meta[name="twitter:image"]')
        .getAttribute("content");
      expect(domOgImage, `${route} DOM og:image matches raw`).toBe(
        rawHead.ogImage[0],
      );
      expect(
        domTwitterImage,
        `${route} DOM twitter:image matches og:image`,
      ).toBe(domOgImage);

      await expect(
        page.locator('head meta[property="og:image:alt"]'),
      ).toHaveAttribute("content", EXPECTED_OG_ALT);
      await expect(
        page.locator('head meta[name="twitter:image:alt"]'),
      ).toHaveAttribute("content", EXPECTED_OG_ALT);
      await expect(
        page.locator('head meta[property="og:image:width"]'),
      ).toHaveAttribute("content", "1200");
      await expect(
        page.locator('head meta[property="og:image:height"]'),
      ).toHaveAttribute("content", "630");
      await expect(page.locator('head meta[property="og:url"]')).toHaveCount(0);
      await expect(
        page.locator('head meta[name="twitter:card"]'),
      ).toHaveAttribute("content", "summary_large_image");
      await expect(
        page.locator('head meta[name="twitter:title"]'),
      ).toHaveAttribute("content", title);
      await expect(
        page.locator('head meta[name="twitter:description"]'),
      ).toHaveAttribute("content", description ?? "");

      const appleIcon = page.locator('head link[rel="apple-touch-icon"]');
      await expect(appleIcon).toHaveCount(1);
      await expect(appleIcon).toHaveAttribute("sizes", "180x180");
      await expect(appleIcon).toHaveAttribute("type", "image/png");
    }
  });

  test("/works?kind=... の絞り込み URL でも canonical は /works になる", async ({
    page,
    request,
  }) => {
    const filteredUrl =
      "/works?kind=%E3%82%B3%E3%83%BC%E3%83%9D%E3%83%AC%E3%83%BC%E3%83%88";
    const expectedCanonical = `${site.url}/works`;

    const rawResponse = await request.get(filteredUrl, { maxRedirects: 0 });
    expect(rawResponse.status()).toBe(200);
    const rawHead = await parseRawHead(page, await rawResponse.text());
    expect(rawHead.canonicals).toEqual([expectedCanonical]);

    await page.goto(filteredUrl);
    await waitForPageReady(page, filteredUrl);
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      "href",
      expectedCanonical,
    );
  });

  test("全 404 経路は通常 UA・Bingbot・Twitterbot で 404 と noindex を返し canonical を持たない", async ({
    page,
    request,
  }) => {
    for (const ua of BOT_USER_AGENTS) {
      for (const route of NOT_FOUND_STATUS_ROUTES) {
        const res = await request.get(route, {
          headers: { "user-agent": ua.value },
          maxRedirects: 0,
        });
        expect(res.status(), `${ua.name} ${route} status`).toBe(404);
        const rawHead = await parseRawHead(page, await res.text());
        expect(
          rawHead.robots.some((content) => content.includes("noindex")),
          `${ua.name} ${route} raw head noindex`,
        ).toBe(true);
        expect(
          rawHead.canonicals,
          `${ua.name} ${route} raw head canonical なし`,
        ).toEqual([]);
      }
    }

    for (const route of NOT_FOUND_STATUS_ROUTES) {
      const response = await page.goto(route);
      expect(response?.status(), `${route} DOM status`).toBe(404);
      const robotsContents = await page
        .locator('head meta[name="robots"]')
        .evaluateAll((elements) =>
          elements.map((el) => el.getAttribute("content") ?? ""),
        );
      expect(
        robotsContents.some((content) => content.includes("noindex")),
        `${route} DOM noindex`,
      ).toBe(true);
      await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);
    }
  });

  test("OGP 画像と apple-icon.png が手元サーバーから PNG として正しいサイズで配信される", async ({
    page,
    request,
    baseURL,
  }) => {
    const localOrigin = new URL(baseURL ?? "http://127.0.0.1:3100").origin;
    await page.goto("/");
    await waitForPageReady(page, "/");

    const ogImageContent = await page
      .locator('head meta[property="og:image"]')
      .getAttribute("content");
    const twitterImageContent = await page
      .locator('head meta[name="twitter:image"]')
      .getAttribute("content");
    expect(ogImageContent).toBeTruthy();
    expect(twitterImageContent).toBe(ogImageContent);

    // 本番 URL を叩かず、origin・pathname を確認したうえで手元サーバーへ問い合わせる
    const ogImageUrl = expectValidOgImageUrl(ogImageContent ?? "", "og:image");
    const ogRes = await request.get(
      `${ogImageUrl.pathname}${ogImageUrl.search}`,
      { maxRedirects: 0 },
    );
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()["content-type"]).toContain("image/png");
    expect(readPngDimensions(await ogRes.body())).toEqual({
      width: 1200,
      height: 630,
    });

    const appleIcon = page.locator('head link[rel="apple-touch-icon"]');
    await expect(appleIcon).toHaveCount(1);
    await expect(appleIcon).toHaveAttribute("sizes", "180x180");
    await expect(appleIcon).toHaveAttribute("type", "image/png");

    const appleIconHref = await appleIcon.getAttribute("href");
    expect(appleIconHref).toBeTruthy();

    const appleIconUrl = new URL(appleIconHref ?? "", localOrigin);
    expect(appleIconUrl.origin).toBe(localOrigin);
    expect(appleIconUrl.pathname).toBe("/apple-icon.png");

    const appleRes = await request.get(
      `${appleIconUrl.pathname}${appleIconUrl.search}`,
      { maxRedirects: 0 },
    );
    expect(appleRes.status()).toBe(200);
    expect(appleRes.headers()["content-type"]).toContain("image/png");
    expect(readPngDimensions(await appleRes.body())).toEqual({
      width: 180,
      height: 180,
    });
  });

  test("/sitemap.xml が全公開 URL のみを返し、各ページが 200 かつ canonical と一致する", async ({
    page,
    request,
  }) => {
    const res = await request.get("/sitemap.xml", { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("xml");

    const xml = await res.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const expectedLocs = [
      site.url,
      `${site.url}/works`,
      `${site.url}/about`,
      `${site.url}/works/sample-company-a`,
      `${site.url}/works/sample-company-b`,
      `${site.url}/works/sample-service-c`,
      `${site.url}/works/sample-personal-tool-d`,
    ];

    expect(locs).toEqual(expectedLocs);
    expect(xml).not.toContain("sample-event-e");
    expect(xml).not.toContain("sample-company-f");
    expect(xml).not.toContain("sample-service-g");
    expect(xml).not.toContain("__placeholder__");

    for (const loc of locs) {
      const parsed = new URL(loc);
      const localPath = parsed.pathname || "/";
      const pageRes = await request.get(localPath, { maxRedirects: 0 });
      expect(pageRes.status(), `${localPath} from sitemap`).toBe(200);
      const rawHead = await parseRawHead(page, await pageRes.text());
      expect(
        rawHead.canonicals,
        `${localPath} canonical matches sitemap`,
      ).toEqual([loc]);
    }
  });

  test("/robots.txt が全クローラー許可と sitemap の URL を返す", async ({
    request,
  }) => {
    const res = await request.get("/robots.txt", { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/plain");

    const body = await res.text();
    expect(body).toContain("User-Agent: *");
    expect(body).toContain("Allow: /");
    expect(body).toContain(`Sitemap: ${site.url}/sitemap.xml`);
    expect(body).not.toContain("Disallow:");
  });
});
