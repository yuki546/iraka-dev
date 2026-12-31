import { expect, test } from "@playwright/test";
import { LEGACY_WORK_REDIRECTS } from "@/lib/works/redirects";
import {
  attachErrorMonitor,
  EXPECTED_SAMPLE_WORK_NAMES,
  EXPECTED_SAMPLE_WORK_NAMES_BY_KIND,
  expectVisibleWorkNames,
  NOT_FOUND_STATUS_ROUTES,
  VALID_ROUTES,
  waitForPageReady,
} from "./helpers";

test.describe("主要機能とルーティング", () => {
  test("架空の見本データ 7 件のみが表示される（.env.local 混入防止の確認）", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/works");
    await waitForPageReady(page, "/works");

    await expect(page.getByRole("status")).toHaveText("7件を表示 ／ 全7件");
    await expectVisibleWorkNames(page, EXPECTED_SAMPLE_WORK_NAMES);

    // 見本データには this-site がないため、/about の制作記事リンクは表示されない
    await page.goto("/about");
    await waitForPageReady(page, "/about");
    await expect(
      page.getByRole("link", { name: "このサイトの制作について" }),
    ).toHaveCount(0);

    monitor.expectNoErrors("sample-data-guard");
  });

  test("正常 7 URL が 200 を返し、pageerror と console.error が発生しない", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);

    for (const route of VALID_ROUTES) {
      const response = await page.goto(route);
      expect(response?.status(), `${route} HTTP status`).toBe(200);
      await waitForPageReady(page, route);

      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page).toHaveTitle(/.+/);

      const description = await page
        .locator('head meta[name="description"]')
        .getAttribute("content");
      expect(
        description?.trim().length,
        `${route} description`,
      ).toBeGreaterThan(0);
    }

    monitor.expectNoErrors("valid-routes");
  });

  test("未知パス・未知 id・一覧専用 id・仮 id は HTTP 404 を返す", async ({
    page,
    request,
  }) => {
    for (const route of NOT_FOUND_STATUS_ROUTES) {
      const apiResponse = await request.get(route, { maxRedirects: 0 });
      expect(apiResponse.status(), `${route} raw HTTP status`).toBe(404);

      const pageResponse = await page.goto(route);
      expect(pageResponse?.status(), `${route} page HTTP status`).toBe(404);
      await expect(
        page.getByRole("heading", { level: 1, name: "ページが見つかりません" }),
      ).toBeVisible();
    }
  });

  test("旧 URL 2 件が 308 で新 URL へ転送される", async ({ request }) => {
    expect(LEGACY_WORK_REDIRECTS).toHaveLength(2);

    for (const { sourceId, destinationId } of LEGACY_WORK_REDIRECTS) {
      const source = `/works/${sourceId}`;
      const destination = `/works/${destinationId}`;
      const response = await request.get(source, { maxRedirects: 0 });
      expect(response.status(), `${source} redirect status`).toBe(308);
      expect(response.headers().location, `${source} Location`).toBe(
        destination,
      );
    }
  });

  test("/works の種別絞り込みが URL へ反映され、再読み込みで保持・不正値で全件表示になる", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/works");
    await waitForPageReady(page, "/works");

    const filterGroup = page.getByRole("group", { name: "種別で絞り込む" });
    await filterGroup.getByRole("button", { name: /コーポレート/ }).click();

    await expect(page).toHaveURL(
      /\/works\?kind=%E3%82%B3%E3%83%BC%E3%83%9D%E3%83%AC%E3%83%BC%E3%83%88$/,
    );
    await expect(page.getByRole("status")).toHaveText("3件を表示 ／ 全7件");
    await expectVisibleWorkNames(
      page,
      EXPECTED_SAMPLE_WORK_NAMES_BY_KIND.コーポレート,
    );

    await page.reload();
    await waitForPageReady(page, "/works");
    await expect(
      filterGroup.getByRole("button", { name: /コーポレート/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText("3件を表示 ／ 全7件");
    await expectVisibleWorkNames(
      page,
      EXPECTED_SAMPLE_WORK_NAMES_BY_KIND.コーポレート,
    );

    await page.goto("/works?kind=%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88");
    await waitForPageReady(page, "/works?kind=イベント");
    await expect(
      filterGroup.getByRole("button", { name: /イベント/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText("1件を表示 ／ 全7件");
    await expectVisibleWorkNames(
      page,
      EXPECTED_SAMPLE_WORK_NAMES_BY_KIND.イベント,
    );

    await page.goto("/works?kind=invalid-kind");
    await waitForPageReady(page, "/works?kind=invalid-kind");
    await expect(
      filterGroup.getByRole("button", { name: /すべて/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText("7件を表示 ／ 全7件");
    await expectVisibleWorkNames(page, EXPECTED_SAMPLE_WORK_NAMES);

    monitor.expectNoErrors("works-filter-url");
  });

  test("/works で絞り込み後に詳細へ移動し、ブラウザの「戻る」で絞り込みが保持される", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/works");
    await waitForPageReady(page, "/works");

    const filterGroup = page.getByRole("group", { name: "種別で絞り込む" });
    await filterGroup.getByRole("button", { name: /コーポレート/ }).click();
    await expect(page).toHaveURL(
      /\/works\?kind=%E3%82%B3%E3%83%BC%E3%83%9D%E3%83%AC%E3%83%BC%E3%83%88$/,
    );
    await expect(page.getByRole("status")).toHaveText("3件を表示 ／ 全7件");
    await expectVisibleWorkNames(
      page,
      EXPECTED_SAMPLE_WORK_NAMES_BY_KIND.コーポレート,
    );

    await page.getByRole("link", { name: /見本の会社A/ }).click();
    await expect(page).toHaveURL(/\/works\/sample-company-a$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /架空の見本データA/,
      }),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(
      /\/works\?kind=%E3%82%B3%E3%83%BC%E3%83%9D%E3%83%AC%E3%83%BC%E3%83%88$/,
    );
    await expect(
      page
        .getByRole("group", { name: "種別で絞り込む" })
        .getByRole("button", { name: /コーポレート/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText("3件を表示 ／ 全7件");
    await expectVisibleWorkNames(
      page,
      EXPECTED_SAMPLE_WORK_NAMES_BY_KIND.コーポレート,
    );

    monitor.expectNoErrors("works-filter-back");
  });

  test("詳細ページの「実績一覧に戻る」リンクは絞り込みのない /works へ戻る", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto(
      "/works?kind=%E3%82%B3%E3%83%BC%E3%83%9D%E3%83%AC%E3%83%BC%E3%83%88",
    );
    await waitForPageReady(page, "/works?kind=コーポレート");

    await page.getByRole("link", { name: /見本の会社A/ }).click();
    await expect(page).toHaveURL(/\/works\/sample-company-a$/);

    await page.getByRole("link", { name: "実績一覧に戻る" }).click();
    await expect(page).toHaveURL(/\/works$/);
    await waitForPageReady(page, "/works");
    await expect(
      page
        .getByRole("group", { name: "種別で絞り込む" })
        .getByRole("button", { name: /すべて/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText("7件を表示 ／ 全7件");
    await expectVisibleWorkNames(page, EXPECTED_SAMPLE_WORK_NAMES);

    monitor.expectNoErrors("works-back-link");
  });
});

test.describe("明暗切替と永続化（クリーンコンテキスト）", () => {
  // OS の配色設定が dark でも既定は light（enableSystem={false}）であることを確認する
  test.use({ colorScheme: "dark" });

  test("切替ボタンによる明暗変更が再読み込み・ページ遷移をまたいで保持される", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/");
    await waitForPageReady(page, "/");

    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

    const toggleButton = page.getByRole("button", {
      name: "明るい配色と暗い配色を切り替える",
    });
    await toggleButton.click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    await page.reload();
    await waitForPageReady(page, "/");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    await page
      .getByRole("navigation", { name: "メイン" })
      .getByRole("link", { name: "プロフィール" })
      .click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    await toggleButton.click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

    await page.reload();
    await waitForPageReady(page, "/about");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

    monitor.expectNoErrors("theme-persistence");
  });
});
