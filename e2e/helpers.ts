import { expect, type Locator, type Page } from "@playwright/test";

/** 見本データ構成で HTTP 200 を返す全 7 ページ */
export const VALID_ROUTES = [
  "/",
  "/about",
  "/works",
  "/works/sample-company-a",
  "/works/sample-company-b",
  "/works/sample-service-c",
  "/works/sample-personal-tool-d",
] as const;

/** axe・横はみ出しの対象に含める 404 経路（未知パス＋一覧専用 id） */
export const NOT_FOUND_AXE_ROUTES = [
  "/not-found-e2e-check",
  "/works/sample-event-e",
] as const;

/** axe・横はみ出しで網羅する全 9 経路 */
export const ALL_CHECK_ROUTES = [
  ...VALID_ROUTES,
  ...NOT_FOUND_AXE_ROUTES,
] as const;

/** HTTP 404 を返すことを検証する各経路（未知パス・未知 id・一覧専用 id・仮 id） */
export const NOT_FOUND_STATUS_ROUTES = [
  "/not-found-e2e-check",
  "/works/nonexistent-work-id",
  "/works/sample-event-e",
  "/works/sample-company-f",
  "/works/sample-service-g",
  "/works/__placeholder__",
] as const;

/** WCAG 2.2 AA 相当までの axe 自動検査タグ */
export const WCAG_AA_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
] as const;

/** axe で検証する 2 種類の画面幅（PC と狭幅モバイル） */
export const AXE_VIEWPORTS = [
  { label: "1280x720", width: 1280, height: 720 },
  { label: "320x812", width: 320, height: 812 },
] as const;

/** 横はみ出しを検証する 320〜1600px の主要幅 */
export const OVERFLOW_VIEWPORT_WIDTHS = [
  320, 359, 360, 375, 376, 640, 768, 1024, 1280, 1600,
] as const;

/** 架空の見本データ 7 件の実績名（.env.local 混入検知用） */
export const EXPECTED_SAMPLE_WORK_NAMES = [
  "見本の会社A",
  "見本の会社B",
  "見本のサービスC",
  "見本の個人開発ツールD",
  "見本のイベントE",
  "見本の会社F",
  "見本のサービスG",
] as const;

/** 種別ごとの架空の見本データ実績名一覧 */
export const EXPECTED_SAMPLE_WORK_NAMES_BY_KIND = {
  コーポレート: ["見本の会社A", "見本の会社B", "見本の会社F"],
  サービス: ["見本のサービスC", "見本のサービスG"],
  イベント: ["見本のイベントE"],
  個人開発: ["見本の個人開発ツールD"],
} as const;

/** 可視状態の実績一覧行（main ul li）の件数と、各実績名の可視表示・並びを検証する */
export async function expectVisibleWorkNames(
  page: Page,
  expectedNames: readonly string[],
): Promise<void> {
  const rows = page.locator("main ul li").filter({ visible: true });
  await expect(rows).toHaveCount(expectedNames.length);
  for (const [index, expectedName] of expectedNames.entries()) {
    await expect(
      rows.nth(index).getByText(expectedName, { exact: true }),
    ).toBeVisible();
  }
}

/** ハイドレーション完了時に role="status" を 1 件だけ描画する経路 */
const ROUTES_WITH_HYDRATED_STATUS = new Set<string>([
  "/works",
  "/works/sample-company-a",
]);

/** Web フォント読込と、クライアント状態を持つページのハイドレーション完了（status 表示）を待つ */
export async function waitForPageReady(
  page: Page,
  route: string,
): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  const { pathname } = new URL(route, "http://localhost");
  if (ROUTES_WITH_HYDRATED_STATUS.has(pathname)) {
    await expect(page.getByRole("status")).toBeVisible();
  }
}

/** 正常ページの pageerror と予期しない console.error を記録する */
export function attachErrorMonitor(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });

  return {
    expectNoErrors(contextLabel: string) {
      expect(pageErrors, `${contextLabel}: pageerror`).toEqual([]);
      expect(consoleErrors, `${contextLabel}: console.error`).toEqual([]);
    },
  };
}

/** Tab キーの連続操作で対象要素へフォーカスが到達することを検証する */
export async function tabUntilFocused(
  page: Page,
  target: Locator,
  maxTabs = 30,
): Promise<void> {
  for (let step = 0; step < maxTabs; step += 1) {
    await page.keyboard.press("Tab");
    const isFocused = await target.evaluate(
      (element) => element === document.activeElement,
    );
    if (isFocused) {
      return;
    }
  }
  await expect(target).toBeFocused();
}
