import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  ALL_CHECK_ROUTES,
  AXE_VIEWPORTS,
  NOT_FOUND_AXE_ROUTES,
  OVERFLOW_VIEWPORT_WIDTHS,
  VALID_ROUTES,
  WCAG_AA_TAGS,
  waitForPageReady,
} from "./helpers";

const NOT_FOUND_ROUTE_SET = new Set<string>(NOT_FOUND_AXE_ROUTES);

test.describe("アクセシビリティ自動検査（axe / WCAG 2.2 AA）", () => {
  // トランジション途中の計測ブレを防ぐため、自動検査中はモーションを抑止する
  test.use({ reducedMotion: "reduce" });

  for (const theme of ["light", "dark"] as const) {
    for (const viewport of AXE_VIEWPORTS) {
      test(`${theme} 配色・${viewport.label} で全ページの axe 違反が 0 件`, async ({
        page,
      }) => {
        // addInitScript は axe の明暗網羅テスト専用に限定して使う
        await page.addInitScript((selectedTheme: string) => {
          window.localStorage.setItem("theme", selectedTheme);
        }, theme);
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });

        const pageErrors: string[] = [];
        const validRouteConsoleErrors: string[] = [];
        let currentRouteIsValid = false;

        page.on("pageerror", (error) => {
          pageErrors.push(error.message);
        });
        page.on("console", (message) => {
          if (currentRouteIsValid && message.type() === "error") {
            validRouteConsoleErrors.push(message.text());
          }
        });

        for (const route of ALL_CHECK_ROUTES) {
          currentRouteIsValid = !NOT_FOUND_ROUTE_SET.has(route);
          const response = await page.goto(route);
          const expectedStatus = currentRouteIsValid ? 200 : 404;
          expect(response?.status(), `${route} HTTP status`).toBe(
            expectedStatus,
          );

          await waitForPageReady(page, route);
          if (theme === "dark") {
            await expect(page.locator("html")).toHaveClass(/\bdark\b/);
          } else {
            await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
          }

          const results = await new AxeBuilder({ page })
            .withTags([...WCAG_AA_TAGS])
            .analyze();

          expect(
            results.violations,
            `${route} (${theme}, ${viewport.label}) の axe 違反`,
          ).toEqual([]);
        }

        expect(pageErrors, `${theme} (${viewport.label}) の pageerror`).toEqual(
          [],
        );
        expect(
          validRouteConsoleErrors,
          `${theme} (${viewport.label}) 正常ページの console.error`,
        ).toEqual([]);
      });
    }
  }
});

test.describe("レスポンシブ横はみ出し検証（320〜1600px）", () => {
  test.use({ reducedMotion: "reduce" });

  for (const route of ALL_CHECK_ROUTES) {
    test(`${route} で幅 320〜1600px に横はみ出しがない`, async ({ page }) => {
      const response = await page.goto(route);
      const expectedStatus = NOT_FOUND_ROUTE_SET.has(route) ? 404 : 200;
      expect(response?.status()).toBe(expectedStatus);
      await waitForPageReady(page, route);

      for (const width of OVERFLOW_VIEWPORT_WIDTHS) {
        await page.setViewportSize({ width, height: 812 });
        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(
          metrics.scrollWidth,
          `${route} width=${width}px で横はみ出しが発生`,
        ).toBeLessThanOrEqual(metrics.clientWidth);
      }
    });
  }

  test("長いコード行がある詳細ページでは pre 枠内のみ横スクロールしページ自体ははみ出さない", async ({
    page,
  }) => {
    const codeWorkRoute = VALID_ROUTES.find(
      (route) => route === "/works/sample-company-b",
    );
    expect(codeWorkRoute).toBe("/works/sample-company-b");

    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto("/works/sample-company-b");
    await waitForPageReady(page, "/works/sample-company-b");

    const pre = page.locator("pre").filter({ visible: true }).first();
    await expect(pre).toBeVisible();
    await expect(pre).toHaveAttribute("tabindex", "0");

    const docMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    const preMetrics = await pre.evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      overflowX: window.getComputedStyle(element).overflowX,
      scrollLeft: element.scrollLeft,
    }));

    expect(docMetrics.scrollWidth).toBeLessThanOrEqual(docMetrics.clientWidth);
    expect(preMetrics.scrollWidth).toBeGreaterThan(preMetrics.clientWidth);
    expect(["auto", "scroll"]).toContain(preMetrics.overflowX);
    expect(preMetrics.scrollLeft).toBe(0);

    // フォーカスして右矢印キーで実際に横スクロールできることを確認する
    await pre.focus();
    await expect(pre).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(() => pre.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);
  });
});
