import { expect, test } from "@playwright/test";
import {
  attachErrorMonitor,
  EXPECTED_SAMPLE_WORK_NAMES,
  EXPECTED_SAMPLE_WORK_NAMES_BY_KIND,
  expectVisibleWorkNames,
  tabUntilFocused,
  waitForPageReady,
} from "./helpers";

test.describe("キーボード操作", () => {
  test("「本文へ移動」スキップリンクで #main へフォーカスが移る", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/");
    await waitForPageReady(page, "/");

    const skipLink = page.getByRole("link", { name: "本文へ移動" });
    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
    monitor.expectNoErrors("skip-link");
  });

  test("ヘッダーメニューをキーボード操作で遷移でき、現在地表示が切り替わる", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/");
    await waitForPageReady(page, "/");

    const nav = page.getByRole("navigation", { name: "メイン" });
    await expect(nav.locator("[aria-current]")).toHaveCount(0);

    const worksLink = nav.getByRole("link", { name: "実績" });
    await tabUntilFocused(page, worksLink);
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/works$/);
    await waitForPageReady(page, "/works");
    await expect(nav.locator("[aria-current]")).toHaveCount(1);
    await expect(worksLink).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("heading", { level: 1, name: "実績一覧" }),
    ).toBeVisible();

    const aboutLink = nav.getByRole("link", { name: "プロフィール" });
    await tabUntilFocused(page, aboutLink);
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/about$/);
    await waitForPageReady(page, "/about");
    await expect(nav.locator("[aria-current]")).toHaveCount(1);
    await expect(aboutLink).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("heading", { level: 1, name: "プロフィール" }),
    ).toBeVisible();
    monitor.expectNoErrors("header-nav-keyboard");
  });

  test("/works の種別絞り込みを矢印移動と Enter / Space で操作できる", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/works");
    await waitForPageReady(page, "/works");

    const filterGroup = page.getByRole("group", { name: "種別で絞り込む" });
    const allButton = filterGroup.getByRole("button", { name: /すべて/ });
    const corporateButton = filterGroup.getByRole("button", {
      name: /コーポレート/,
    });
    const serviceButton = filterGroup.getByRole("button", { name: /サービス/ });

    await tabUntilFocused(page, allButton);
    await expect(allButton).toHaveAttribute("aria-pressed", "true");
    await expectVisibleWorkNames(page, EXPECTED_SAMPLE_WORK_NAMES);

    // 矢印キーではフォーカスのみ移動し、選択状態と一覧行は変わらない
    await page.keyboard.press("ArrowRight");
    await expect(corporateButton).toBeFocused();
    await expect(corporateButton).toHaveAttribute("aria-pressed", "false");
    await expect(page).toHaveURL(/\/works$/);
    await expectVisibleWorkNames(page, EXPECTED_SAMPLE_WORK_NAMES);

    // Enter で選択が確定し、URL・件数表示・一覧行が更新される
    await page.keyboard.press("Enter");
    await expect(corporateButton).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(
      /\/works\?kind=%E3%82%B3%E3%83%BC%E3%83%9D%E3%83%AC%E3%83%BC%E3%83%88$/,
    );
    await expect(page.getByRole("status")).toHaveText("3件を表示 ／ 全7件");
    await expectVisibleWorkNames(
      page,
      EXPECTED_SAMPLE_WORK_NAMES_BY_KIND.コーポレート,
    );

    // 矢印移動後に Space でも選択できる
    await page.keyboard.press("ArrowRight");
    await expect(serviceButton).toBeFocused();
    await expect(serviceButton).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("Space");
    await expect(serviceButton).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(
      /\/works\?kind=%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9$/,
    );
    await expect(page.getByRole("status")).toHaveText("2件を表示 ／ 全7件");
    await expectVisibleWorkNames(
      page,
      EXPECTED_SAMPLE_WORK_NAMES_BY_KIND.サービス,
    );
    monitor.expectNoErrors("works-filter-keyboard");
  });

  test("明暗切替ボタンをキーボードで操作できる", async ({ page }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/");
    await waitForPageReady(page, "/");

    const toggleButton = page.getByRole("button", {
      name: "明るい配色と暗い配色を切り替える",
    });
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

    await tabUntilFocused(page, toggleButton);
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    await page.keyboard.press("Space");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    monitor.expectNoErrors("theme-toggle-keyboard");
  });

  test("トップページの 3 層図をキーボードで重ねてみる／分けてみるに切り替えられる", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto("/");
    await waitForPageReady(page, "/");

    const figure = page.locator("figure[data-joined]").filter({
      visible: true,
    });
    const joinButton = page.getByRole("button", { name: "重ねてみる" });

    await expect(figure).toHaveAttribute("data-joined", "false");
    await tabUntilFocused(page, joinButton);
    await page.keyboard.press("Enter");

    const splitButton = page.getByRole("button", { name: "分けてみる" });
    await expect(splitButton).toBeVisible();
    await expect(figure).toHaveAttribute("data-joined", "true");

    await page.keyboard.press("Space");
    await expect(
      page.getByRole("button", { name: "重ねてみる" }),
    ).toBeVisible();
    await expect(figure).toHaveAttribute("data-joined", "false");
    monitor.expectNoErrors("layer-stack-keyboard");
  });
});
