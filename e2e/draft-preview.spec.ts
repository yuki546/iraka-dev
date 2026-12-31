import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { LEGACY_WORK_REDIRECTS } from "@/lib/works/redirects";
import {
  SAMPLE_UNPUBLISHED_DRAFT_HEADLINE,
  SAMPLE_UNPUBLISHED_DRAFT_ID,
} from "@/lib/works/sample-draft";
import { E2E_PREVIEW_SECRET, E2E_SITES_PAGE_KEY } from "./constants";
import {
  AXE_VIEWPORTS,
  attachErrorMonitor,
  OVERFLOW_VIEWPORT_WIDTHS,
  WCAG_AA_TAGS,
  waitForPageReady,
} from "./helpers";

const TARGET_WORK_ID = "sample-company-a";
const TARGET_WORK_ROUTE = `/works/${TARGET_WORK_ID}`;
const OTHER_WORK_ROUTE = "/works/sample-company-b";
const PUBLISHED_HEADLINE_A = "架空の見本データA：条件絞り込みと一覧表の構成例";
const DRAFT_HEADLINE_A = `${PUBLISHED_HEADLINE_A}（下書きプレビュー見本）`;
const PUBLISHED_HEADLINE_B =
  "架空の見本データB：テンプレート構成とコードブロックの表示例";

function buildDraftEnableUrl(params: {
  readonly secret?: string;
  readonly id?: string;
  readonly draftKey?: string;
}): string {
  const search = new URLSearchParams();
  if (params.secret !== undefined) {
    search.set("secret", params.secret);
  }
  if (params.id !== undefined) {
    search.set("id", params.id);
  }
  if (params.draftKey !== undefined) {
    search.set("draftKey", params.draftKey);
  }
  return `/api/draft?${search.toString()}`;
}

test.describe("microCMS 下書きプレビュー（/api/draft・プレビューバナー）", () => {
  test("不正シークレット・不正パラメータ・未知 id・一覧専用 id・不正メソッドをフェイルクローズで拒否し Cookie を発行しない", async ({
    request,
  }) => {
    const rejectedCases = [
      {
        label: "シークレット欠落",
        url: buildDraftEnableUrl({ id: TARGET_WORK_ID, draftKey: "dk" }),
        expectedStatus: 401,
      },
      {
        label: "シークレット不一致",
        url: buildDraftEnableUrl({
          secret: "wrong_dummy_preview_secret_token_0123456789",
          id: TARGET_WORK_ID,
          draftKey: "dk",
        }),
        expectedStatus: 401,
      },
      {
        label: "オープンリダイレクト試行（外部 URL）",
        url: buildDraftEnableUrl({
          secret: E2E_PREVIEW_SECRET,
          id: "https://evil.example",
          draftKey: "dk",
        }),
        expectedStatus: 400,
      },
      {
        label: "オープンリダイレクト試行（//evil.example）",
        url: buildDraftEnableUrl({
          secret: E2E_PREVIEW_SECRET,
          id: "//evil.example",
          draftKey: "dk",
        }),
        expectedStatus: 400,
      },
      {
        label: "パストラバーサル試行",
        url: buildDraftEnableUrl({
          secret: E2E_PREVIEW_SECRET,
          id: "../about",
          draftKey: "dk",
        }),
        expectedStatus: 400,
      },
      {
        label: "旧 URL 転送予約 id",
        url: buildDraftEnableUrl({
          secret: E2E_PREVIEW_SECRET,
          id: LEGACY_WORK_REDIRECTS[0]?.sourceId ?? "cjp6xrngho9c",
          draftKey: "dk",
        }),
        expectedStatus: 400,
      },
      {
        label: "空白を含む不正 draftKey",
        url: buildDraftEnableUrl({
          secret: E2E_PREVIEW_SECRET,
          id: TARGET_WORK_ID,
          draftKey: "invalid key",
        }),
        expectedStatus: 400,
      },
      {
        label: "未知の実績 id",
        url: buildDraftEnableUrl({
          secret: E2E_PREVIEW_SECRET,
          id: "nonexistent-work-id",
          draftKey: "dk",
        }),
        expectedStatus: 404,
      },
      {
        label: "詳細ページを持たない一覧専用 id",
        url: buildDraftEnableUrl({
          secret: E2E_PREVIEW_SECRET,
          id: "sample-event-e",
          draftKey: "dk",
        }),
        expectedStatus: 404,
      },
    ] as const;

    for (const testCase of rejectedCases) {
      const res = await request.get(testCase.url, { maxRedirects: 0 });
      expect(res.status(), testCase.label).toBe(testCase.expectedStatus);
      expect(res.headers()["cache-control"], testCase.label).toContain(
        "no-store",
      );
      expect(res.headers()["referrer-policy"], testCase.label).toBe(
        "no-referrer",
      );
      expect(res.headers()["x-robots-tag"], testCase.label).toBe(
        "noindex, nofollow",
      );
      expect(res.headers()["set-cookie"], testCase.label).toBeUndefined();
    }

    const postDraftRes = await request.post("/api/draft", { maxRedirects: 0 });
    expect(postDraftRes.status()).toBe(405);

    const headDraftRes = await request.head(
      buildDraftEnableUrl({
        secret: E2E_PREVIEW_SECRET,
        id: TARGET_WORK_ID,
        draftKey: "dk_head_probe",
      }),
      { maxRedirects: 0 },
    );
    expect(headDraftRes.status()).toBe(405);
    expect(headDraftRes.headers().allow).toBe("GET");
    expect(headDraftRes.headers()["cache-control"]).toContain("no-store");
    expect(headDraftRes.headers()["set-cookie"]).toBeUndefined();

    const getExitRes = await request.get("/api/draft/exit", {
      maxRedirects: 0,
    });
    expect(getExitRes.status()).toBe(405);

    const crossSiteExitRes = await request.post("/api/draft/exit", {
      headers: {
        "sec-fetch-site": "cross-site",
        origin: "https://evil.example",
      },
      maxRedirects: 0,
    });
    expect(crossSiteExitRes.status()).toBe(403);
    expect(crossSiteExitRes.headers()["set-cookie"]).toBeUndefined();
  });

  test("有効なシークレットで相対パスへ 307 遷移して下書きとバナーを表示し、対象 id 限定の noindex・キーボード終了・キャッシュ非汚染を満たす", async ({
    browser,
    page,
    request,
  }) => {
    const monitor = attachErrorMonitor(page);

    const enableUrl = buildDraftEnableUrl({
      secret: E2E_PREVIEW_SECRET,
      id: TARGET_WORK_ID,
      draftKey: "e2e_draft_key_01",
    });

    // HTTP 応答の直接検証（307・相対 Location・Set-Cookie・抑止ヘッダー）
    const rawEnableRes = await request.get(enableUrl, { maxRedirects: 0 });
    expect(rawEnableRes.status()).toBe(307);
    expect(rawEnableRes.headers().location).toBe(TARGET_WORK_ROUTE);
    expect(rawEnableRes.headers()["cache-control"]).toContain("no-store");
    expect(rawEnableRes.headers()["referrer-policy"]).toBe("no-referrer");
    expect(rawEnableRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    const setCookieHeader = rawEnableRes
      .headersArray()
      .filter((h) => h.name.toLowerCase() === "set-cookie")
      .map((h) => h.value)
      .join("\n");
    expect(setCookieHeader).toContain("__prerender_bypass=");
    expect(setCookieHeader).toContain("iraka_draft_preview=");

    // 通常訪問時はバナーなし・公開見出し・canonical あり・noindex なし
    await page.goto(TARGET_WORK_ROUTE);
    await waitForPageReady(page, TARGET_WORK_ROUTE);
    await expect(
      page.locator('aside[aria-label="下書きプレビュー"]'),
    ).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      PUBLISHED_HEADLINE_A,
    );
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);

    // プレビュー有効化 → 対象詳細ページで 200・バナー・下書き見出し・noindex・private, no-store が返される
    const draftPageRes = await page.goto(enableUrl);
    expect(draftPageRes?.status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${TARGET_WORK_ROUTE}$`));
    const draftCacheControl = draftPageRes?.headers()["cache-control"] ?? "";
    expect(draftCacheControl).toContain("private");
    expect(draftCacheControl).toContain("no-store");
    await waitForPageReady(page, TARGET_WORK_ROUTE);

    // プレビュー継続中でも別ブラウザコンテキストの一般訪問者には 200 で公開版のみが配信される
    const visitorContext = await browser.newContext();
    try {
      const visitorPage = await visitorContext.newPage();
      const visitorRes = await visitorPage.goto(TARGET_WORK_ROUTE);
      expect(visitorRes?.status()).toBe(200);
      await waitForPageReady(visitorPage, TARGET_WORK_ROUTE);
      await expect(
        visitorPage.locator('aside[aria-label="下書きプレビュー"]'),
      ).toHaveCount(0);
      await expect(visitorPage.getByRole("heading", { level: 1 })).toHaveText(
        PUBLISHED_HEADLINE_A,
      );
    } finally {
      await visitorContext.close();
    }

    const banner = page.locator('aside[aria-label="下書きプレビュー"]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("下書きプレビューモード中です");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      DRAFT_HEADLINE_A,
    );
    // 検索デモの role="status" が一意のまま競合しないこと
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 1〜5件を表示（1 / 3ページ）",
    );

    const draftRobots = await page
      .locator('head meta[name="robots"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("content") ?? ""));
    expect(draftRobots.some((c) => c.includes("noindex"))).toBe(true);
    expect(draftRobots.some((c) => c.includes("nofollow"))).toBe(true);
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);

    // 別 id の詳細ページではバナーは維持しつつ公開版が表示され noindex は付かない
    await page.goto(OTHER_WORK_ROUTE);
    await waitForPageReady(page, OTHER_WORK_ROUTE);
    await expect(banner).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      PUBLISHED_HEADLINE_B,
    );
    const otherRobots = await page
      .locator('head meta[name="robots"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("content") ?? ""));
    expect(otherRobots.some((c) => c.includes("noindex"))).toBe(false);

    // 対象ページに戻り、初回 Tab でスキップリンク → 次の Tab で「プレビューを終了」→ Enter で終了できる
    await page.goto(TARGET_WORK_ROUTE);
    await waitForPageReady(page, TARGET_WORK_ROUTE);
    const skipLink = page.getByRole("link", { name: "本文へ移動" });
    const exitButton = banner.getByRole("button", {
      name: "プレビューを終了",
    });

    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(exitButton).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/works$/);
    await waitForPageReady(page, "/works");
    await expect(banner).toHaveCount(0);

    // 終了後は __prerender_bypass と iraka_draft_preview の両 Cookie が消滅している
    const remainingCookieNames = (await page.context().cookies()).map(
      (cookie) => cookie.name,
    );
    expect(remainingCookieNames).not.toContain("__prerender_bypass");
    expect(remainingCookieNames).not.toContain("iraka_draft_preview");

    // 終了後に同じ詳細ページを再訪すると公開版キャッシュが無傷で表示される
    await page.goto(TARGET_WORK_ROUTE);
    await waitForPageReady(page, TARGET_WORK_ROUTE);
    await expect(banner).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      PUBLISHED_HEADLINE_A,
    );
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);

    monitor.expectNoErrors("draft-preview-lifecycle");
  });

  test("公開一覧・generateStaticParams 外の新規未公開下書き id でも、通常 404 → プレビュー中 200 → 別コンテキスト 404 → 終了後 404 で隔離動作する", async ({
    browser,
    page,
    request,
  }) => {
    const unpublishedRoute = `/works/${SAMPLE_UNPUBLISHED_DRAFT_ID}`;

    // 通常訪問時は事前生成対象外のため HTTP 404
    const initialRawRes = await request.get(unpublishedRoute, {
      maxRedirects: 0,
    });
    expect(initialRawRes.status()).toBe(404);

    // draftKey なしの /api/draft も未公開のため 404 で拒否し Cookie を発行しない
    const withoutDraftKeyRes = await request.get(
      buildDraftEnableUrl({
        secret: E2E_PREVIEW_SECRET,
        id: SAMPLE_UNPUBLISHED_DRAFT_ID,
      }),
      { maxRedirects: 0 },
    );
    expect(withoutDraftKeyRes.status()).toBe(404);
    expect(withoutDraftKeyRes.headers()["set-cookie"]).toBeUndefined();

    // draftKey 付きでプレビュー有効化すると HTTP 200 で下書き詳細とバナーを描画する
    const monitor = attachErrorMonitor(page);
    const previewRes = await page.goto(
      buildDraftEnableUrl({
        secret: E2E_PREVIEW_SECRET,
        id: SAMPLE_UNPUBLISHED_DRAFT_ID,
        draftKey: "e2e_unpublished_draft_key_01",
      }),
    );
    expect(previewRes?.status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${unpublishedRoute}$`));
    const cacheControl = previewRes?.headers()["cache-control"] ?? "";
    expect(cacheControl).toContain("private");
    expect(cacheControl).toContain("no-store");
    await waitForPageReady(page, unpublishedRoute);

    const banner = page.locator('aside[aria-label="下書きプレビュー"]');
    await expect(banner).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      SAMPLE_UNPUBLISHED_DRAFT_HEADLINE,
    );

    const robots = await page
      .locator('head meta[name="robots"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("content") ?? ""));
    expect(
      robots.some((c) => c.includes("noindex") && c.includes("nofollow")),
    ).toBe(true);
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);

    // プレビュー継続中でも独立ブラウザコンテキストの一般訪問者には HTTP 404 のまま漏れない
    const visitorContext = await browser.newContext();
    try {
      const visitorPage = await visitorContext.newPage();
      const visitorRes = await visitorPage.goto(unpublishedRoute);
      expect(visitorRes?.status()).toBe(404);
      await expect(
        visitorPage.getByRole("heading", {
          level: 1,
          name: "ページが見つかりません",
        }),
      ).toBeVisible();
    } finally {
      await visitorContext.close();
    }

    // プレビューを終了すると /works へ戻り、未公開ルートへの再アクセスも HTTP 404 に戻る
    await banner.getByRole("button", { name: "プレビューを終了" }).click();
    await expect(page).toHaveURL(/\/works$/);
    await waitForPageReady(page, "/works");
    await expect(banner).toHaveCount(0);

    monitor.expectNoErrors("unpublished-draft-preview");

    const afterExitRawRes = await request.get(unpublishedRoute, {
      maxRedirects: 0,
    });
    expect(afterExitRawRes.status()).toBe(404);
  });

  test("Draft Mode 有効中に未知の実績 id へアクセスした場合も HTTP 404 を返す", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.goto(
      buildDraftEnableUrl({
        secret: E2E_PREVIEW_SECRET,
        id: TARGET_WORK_ID,
        draftKey: "e2e_draft_key_404_check",
      }),
    );
    await expect(page).toHaveURL(new RegExp(`${TARGET_WORK_ROUTE}$`));

    const notFoundRes = await page.goto("/works/nonexistent-work-id");
    expect(notFoundRes?.status()).toBe(404);
    await expect(
      page.locator('aside[aria-label="下書きプレビュー"]'),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: "ページが見つかりません" }),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("Referrer-Policy: no-referrer の限定公開ページ上からもプレビュー終了ボタンで正常に終了できる", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);

    await page.goto(
      buildDraftEnableUrl({
        secret: E2E_PREVIEW_SECRET,
        id: TARGET_WORK_ID,
        draftKey: "e2e_draft_key_02",
      }),
    );
    await expect(page).toHaveURL(new RegExp(`${TARGET_WORK_ROUTE}$`));

    const sitesRoute = `/sites/${E2E_SITES_PAGE_KEY}`;
    const sitesRes = await page.goto(sitesRoute);
    expect(sitesRes?.status()).toBe(200);
    await waitForPageReady(page, sitesRoute);

    const banner = page.locator('aside[aria-label="下書きプレビュー"]');
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "プレビューを終了" }).click();

    await expect(page).toHaveURL(/\/works$/);
    await waitForPageReady(page, "/works");
    await expect(banner).toHaveCount(0);

    // 終了後は __prerender_bypass と iraka_draft_preview の両 Cookie が消滅している
    const remainingCookieNames = (await page.context().cookies()).map(
      (cookie) => cookie.name,
    );
    expect(remainingCookieNames).not.toContain("__prerender_bypass");
    expect(remainingCookieNames).not.toContain("iraka_draft_preview");

    monitor.expectNoErrors("draft-exit-from-no-referrer-page");
  });

  test("プレビューバナー表示状態で幅 320〜1600px に横はみ出しがない", async ({
    page,
  }) => {
    await page.goto(
      buildDraftEnableUrl({
        secret: E2E_PREVIEW_SECRET,
        id: TARGET_WORK_ID,
        draftKey: "e2e_draft_key_overflow",
      }),
    );
    await waitForPageReady(page, TARGET_WORK_ROUTE);
    await expect(
      page.locator('aside[aria-label="下書きプレビュー"]'),
    ).toBeVisible();

    for (const width of OVERFLOW_VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 812 });
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        metrics.scrollWidth,
        `draft banner width=${width}px で横はみ出しが発生`,
      ).toBeLessThanOrEqual(metrics.clientWidth);
    }
  });

  test.describe("プレビューバナー表示中の明暗 axe WCAG 2.2 AA 検査", () => {
    test.use({ reducedMotion: "reduce" });

    for (const theme of ["light", "dark"] as const) {
      for (const viewport of AXE_VIEWPORTS) {
        test(`${theme} 配色・${viewport.label} でバナー表示中の axe 違反と color-contrast 未判定が 0 件`, async ({
          page,
        }) => {
          await page.addInitScript((selectedTheme: string) => {
            window.localStorage.setItem("theme", selectedTheme);
          }, theme);
          await page.setViewportSize({
            width: viewport.width,
            height: viewport.height,
          });

          await page.goto(
            buildDraftEnableUrl({
              secret: E2E_PREVIEW_SECRET,
              id: TARGET_WORK_ID,
              draftKey: "e2e_draft_key_axe",
            }),
          );
          await waitForPageReady(page, TARGET_WORK_ROUTE);
          await expect(
            page.locator('aside[aria-label="下書きプレビュー"]'),
          ).toBeVisible();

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
