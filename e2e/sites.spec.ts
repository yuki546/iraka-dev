import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { E2E_SITES_PAGE_KEY } from "./constants";
import {
  ALL_CHECK_ROUTES,
  AXE_VIEWPORTS,
  attachErrorMonitor,
  OVERFLOW_VIEWPORT_WIDTHS,
  tabUntilFocused,
  WCAG_AA_TAGS,
  waitForPageReady,
} from "./helpers";

const VALID_SITES_ROUTE = `/sites/${E2E_SITES_PAGE_KEY}`;

const INVALID_SITES_ROUTES = [
  "/sites",
  "/sites/wrong_sites_page_key_token_0123456789",
  "/sites/short-key",
  `/sites/${E2E_SITES_PAGE_KEY}/extra`,
  "/sites/%652e_dummy_sites_page_key_token_0123456789",
] as const;

const USER_AGENTS = [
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

test.describe("限定公開ページ（/sites/[key]）", () => {
  test("不正キー・階層不一致は通常 UA・Bingbot・Twitterbot のすべてで HTTP 404・no-referrer・noindex を返し内容を一切露出しない", async ({
    page,
    request,
  }) => {
    for (const ua of USER_AGENTS) {
      for (const route of INVALID_SITES_ROUTES) {
        const res = await request.get(route, {
          headers: { "user-agent": ua.value },
          maxRedirects: 0,
        });
        expect(res.status(), `${ua.name} ${route} status`).toBe(404);
        expect(res.headers()["referrer-policy"]).toBe("no-referrer");
        expect(res.headers()["x-robots-tag"]).toBe("noindex, nofollow");
        expect(res.headers()["cache-control"]).toContain("no-store");

        const html = await res.text();
        expect(html).not.toContain("担当サイト一覧");
        expect(html).not.toContain("見本サイト01");
      }
    }

    const pageRes = await page.goto(
      "/sites/wrong_sites_page_key_token_0123456789",
    );
    expect(pageRes?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "ページが見つかりません" }),
    ).toBeVisible();
  });

  test("有効キーでは 200・noindex, nofollow・no-referrer・private, no-store・canonical なしを返し、URL あり 14 件＋URL なし補足あり 1 件を描画する", async ({
    page,
    request,
  }) => {
    const monitor = attachErrorMonitor(page);

    for (const ua of USER_AGENTS) {
      const rawRes = await request.get(VALID_SITES_ROUTE, {
        headers: { "user-agent": ua.value },
        maxRedirects: 0,
      });
      expect(rawRes.status(), `${ua.name} status`).toBe(200);
      expect(rawRes.headers()["referrer-policy"]).toBe("no-referrer");
      expect(rawRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");
      const cacheControl = rawRes.headers()["cache-control"] ?? "";
      expect(cacheControl).toContain("private");
      expect(cacheControl).toContain("no-store");
      expect(cacheControl).not.toContain("s-maxage");
      expect(rawRes.headers()["x-nextjs-cache"]).toBeUndefined();

      const rawHead = await page.evaluate(
        (rawHtml: string) => {
          const doc = new DOMParser().parseFromString(rawHtml, "text/html");
          return {
            robots: Array.from(
              doc.head.querySelectorAll('meta[name="robots"]'),
            ).map((el) => el.getAttribute("content") ?? ""),
            canonicals: Array.from(
              doc.head.querySelectorAll('link[rel="canonical"]'),
            ).map((el) => el.getAttribute("href") ?? ""),
            ogUrls: Array.from(
              doc.head.querySelectorAll('meta[property="og:url"]'),
            ).map((el) => el.getAttribute("content") ?? ""),
          };
        },
        await rawRes.text(),
      );

      expect(
        rawHead.robots.some(
          (c) => c.includes("noindex") && c.includes("nofollow"),
        ),
        `${ua.name} raw robots noindex, nofollow`,
      ).toBe(true);
      expect(rawHead.canonicals, `${ua.name} canonical なし`).toEqual([]);
      expect(rawHead.ogUrls, `${ua.name} og:url なし`).toEqual([]);
    }

    const response = await page.goto(VALID_SITES_ROUTE);
    expect(response?.status()).toBe(200);
    await waitForPageReady(page, VALID_SITES_ROUTE);

    await expect(
      page.getByRole("heading", { level: 1, name: "担当サイト一覧" }),
    ).toBeVisible();
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);

    const rows = page.locator("main table tbody tr");
    await expect(rows).toHaveCount(15);

    const links = page.locator("main table tbody a");
    await expect(links).toHaveCount(14);

    const linkAttrs = await links.evaluateAll((elements) =>
      elements.map((el) => ({
        href: el.getAttribute("href"),
        rel: el.getAttribute("rel"),
        referrerPolicy: el.getAttribute("referrerpolicy"),
      })),
    );
    for (const attr of linkAttrs) {
      expect(attr.href).toMatch(/^https:\/\/example\.com\/sample-site-\d{2}$/);
      expect(attr.rel).toBe("noopener noreferrer");
      expect(attr.referrerPolicy).toBe("no-referrer");
    }

    // URL あり＋補足あり項目（13 行目）
    const rowWithUrlAndNote = rows.nth(12);
    await expect(
      rowWithUrlAndNote.getByRole("link", {
        name: "見本サイト13（架空コーポレート見本13）",
      }),
    ).toBeVisible();
    await expect(rowWithUrlAndNote).toContainText(
      "見本補足：リンクと補足文を併用する架空サンプル項目です。",
    );

    // work 参照が null の項目（14 行目）
    await expect(rows.nth(13).locator("td").nth(1)).toHaveText("—");

    // URL なし＋補足あり項目（15 行目）はリンクを持たずテキストと補足を表示する
    const rowWithoutUrl = rows.nth(14);
    await expect(rowWithoutUrl.locator("a")).toHaveCount(0);
    await expect(rowWithoutUrl).toContainText(
      "見本サイト15（架空サンプル・URL非掲載）",
    );
    await expect(rowWithoutUrl).toContainText(
      "見本補足：URLを置かず名称と補足のみを表示する架空サンプル項目です。",
    );
    await expect(rowWithoutUrl.locator("td").nth(1)).toHaveText(
      "見本のサービスG",
    );

    // キーボード Tab 操作で先頭のサイト外部リンクへフォーカス到達できる
    const firstSiteLink = rows
      .first()
      .getByRole("link", { name: "見本サイト01（架空コーポレートA）" });
    await tabUntilFocused(page, firstSiteLink);
    await expect(firstSiteLink).toBeFocused();

    monitor.expectNoErrors("valid-sites-page");
  });

  test("/sitemap.xml・/robots.txt・全公開ページおよび 404 ページに /sites のパスや導線が一切露出しない", async ({
    page,
    request,
  }) => {
    const sitemapRes = await request.get("/sitemap.xml", { maxRedirects: 0 });
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).not.toContain("/sites");
    expect(sitemapText).not.toContain(E2E_SITES_PAGE_KEY);

    const robotsRes = await request.get("/robots.txt", { maxRedirects: 0 });
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).not.toContain("/sites");
    expect(robotsText).not.toContain("Disallow:");

    for (const route of ALL_CHECK_ROUTES) {
      await page.goto(route);
      await waitForPageReady(page, route);
      await expect(
        page.locator('a[href*="/sites"]'),
        `${route} に /sites への導線がないこと`,
      ).toHaveCount(0);
    }
  });

  test("/sites/[key] で幅 320〜1600px に横はみ出しがない", async ({ page }) => {
    const response = await page.goto(VALID_SITES_ROUTE);
    expect(response?.status()).toBe(200);
    await waitForPageReady(page, VALID_SITES_ROUTE);

    const tableContainer = page.locator("main div.overflow-x-auto");
    await expect(tableContainer).toBeVisible();
    await expect(tableContainer.locator("table")).toBeVisible();

    for (const width of OVERFLOW_VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 812 });
      const docMetrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      const tableMetrics = await tableContainer.evaluate((element) => ({
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
      }));

      expect(docMetrics.clientWidth).toBeGreaterThan(0);
      expect(
        docMetrics.scrollWidth,
        `${VALID_SITES_ROUTE} width=${width}px で横はみ出しが発生`,
      ).toBeLessThanOrEqual(docMetrics.clientWidth);

      expect(tableMetrics.clientWidth).toBeGreaterThan(0);
      expect(
        tableMetrics.scrollWidth,
        `${VALID_SITES_ROUTE} width=${width}px でテーブル枠内に不要な横はみ出しが発生`,
      ).toBeLessThanOrEqual(tableMetrics.clientWidth);
    }
  });

  test.describe("限定公開ページの明暗 axe WCAG 2.2 AA 検査", () => {
    test.use({ reducedMotion: "reduce" });

    for (const theme of ["light", "dark"] as const) {
      for (const viewport of AXE_VIEWPORTS) {
        test(`${theme} 配色・${viewport.label} で /sites/[key] の axe 違反と color-contrast 未判定が 0 件`, async ({
          page,
        }) => {
          await page.addInitScript((selectedTheme: string) => {
            window.localStorage.setItem("theme", selectedTheme);
          }, theme);
          await page.setViewportSize({
            width: viewport.width,
            height: viewport.height,
          });

          const response = await page.goto(VALID_SITES_ROUTE);
          expect(response?.status()).toBe(200);
          await waitForPageReady(page, VALID_SITES_ROUTE);

          if (theme === "dark") {
            await expect(page.locator("html")).toHaveClass(/\bdark\b/);
          } else {
            await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
          }

          const results = await new AxeBuilder({ page })
            .withTags([...WCAG_AA_TAGS])
            .analyze();

          expect(results.violations).toEqual([]);
          expect(
            results.incomplete.filter((rule) => rule.id === "color-contrast"),
          ).toEqual([]);
        });
      }
    }
  });
});
