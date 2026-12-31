import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { site } from "@/lib/site";
import {
  AXE_VIEWPORTS,
  attachErrorMonitor,
  tabUntilFocused,
  WCAG_AA_TAGS,
  waitForPageReady,
} from "./helpers";

const DEMO_ROUTE = "/works/sample-company-a";

/** URL の searchParams が期待するキーと値に完全一致するまで待機する */
async function expectSearchParams(
  page: Page,
  expected: Readonly<Record<string, string>>,
): Promise<void> {
  const expectedEntries = Object.entries(expected).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  await expect
    .poll(() => {
      const url = new URL(page.url());
      return [...url.searchParams.entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      );
    })
    .toEqual(expectedEntries);
}

/** 検索デモ表の可視行の業務名（先頭列）を検証する */
async function expectDemoTableNames(
  page: Page,
  expectedNames: readonly string[],
): Promise<void> {
  const tableRegion = page.getByRole("region", { name: /検索結果一覧表/ });
  const rows = tableRegion.locator("tbody tr");
  await expect(rows).toHaveCount(expectedNames.length);
  for (const [index, name] of expectedNames.entries()) {
    await expect(rows.nth(index).locator("td").first()).toHaveText(name);
  }
}

test.describe("業務実績の検索デモ（/works/sample-company-a）", () => {
  test("初期表示・列順・複数分類・ページ送り・1ページ目リセット・フリーワード・0件リセットが正しく動作する", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto(DEMO_ROUTE);
    await waitForPageReady(page, DEMO_ROUTE);

    // 列順が「業務名 / 年度 / 分野 / 地域」であること
    const tableRegion = page.getByRole("region", { name: /検索結果一覧表/ });
    const headerTexts = await tableRegion.locator("thead th").allTextContents();
    expect(headerTexts).toEqual(["業務名", "年度", "分野", "地域"]);

    // 初期状態（14 件中 1〜5 件・1 / 3 ページ）
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 1〜5件を表示（1 / 3ページ）",
    );
    await expectDemoTableNames(page, [
      "見本1号橋 耐震補強詳細設計",
      "見本川上流 堤防点検・防災計画",
      "見本東バイパス 道路改良設計",
      "見本北浄水場 更新基本設計",
      "見本湾岸 高潮対策検討調査",
    ]);

    const pagination = page.getByRole("navigation", {
      name: "検索結果のページ送り",
    });
    const prevButton = pagination.getByRole("button", { name: "前へ" });
    const nextButton = pagination.getByRole("button", { name: "次へ" });
    await expect(prevButton).toHaveAttribute("aria-disabled", "true");
    await expect(prevButton).toHaveJSProperty("disabled", false);
    expect(
      await prevButton.evaluate((el) => window.getComputedStyle(el).cursor),
    ).toBe("not-allowed");
    await expect(
      pagination.getByRole("button", { name: "1ページ目" }),
    ).toHaveAttribute("aria-current", "page");

    // ページ送り（2 ページ目 → 3 ページ目）
    await nextButton.click();
    await expectSearchParams(page, { page: "2" });
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 6〜10件を表示（2 / 3ページ）",
    );
    await expectDemoTableNames(page, [
      "見本中央駅前 交通広場再整備計画",
      "見本2号トンネル 定期点検調査",
      "見本川下流 流域治水基本設計",
      "見本南処理区 下水道耐震診断",
      "見本西地区 歩行空間整備計画",
    ]);

    await pagination.getByRole("button", { name: "3ページ目" }).click();
    await expectSearchParams(page, { page: "3" });
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 11〜14件を表示（3 / 3ページ）",
    );
    await expect(nextButton).toHaveAttribute("aria-disabled", "true");

    // 分野を 1 つ選ぶと 1 ページ目へ戻り、1 ページ以下ではページ送りが非表示になる
    const fieldGroup = page.getByRole("group", { name: "分野" });
    const yearGroup = page.getByRole("group", { name: "年度" });
    await fieldGroup.getByRole("button", { name: "橋梁・道路" }).click();
    await expectSearchParams(page, { field: "bridge" });
    await expect(page.getByRole("status")).toHaveText(
      "4件中 1〜4件を表示（全14件・1 / 1ページ）",
    );
    await expect(pagination).toHaveCount(0);

    // 複数分類（同軸内 OR）で 8 件・2 ページになり、2 ページ目へ送れる
    await fieldGroup.getByRole("button", { name: "河川・防災" }).click();
    await expectSearchParams(page, { field: "bridge,river" });
    await expect(page.getByRole("status")).toHaveText(
      "8件中 1〜5件を表示（全14件・1 / 2ページ）",
    );
    await pagination.getByRole("button", { name: "2ページ目" }).click();
    await expectSearchParams(page, { field: "bridge,river", page: "2" });
    await expect(page.getByRole("status")).toHaveText(
      "8件中 6〜8件を表示（全14件・2 / 2ページ）",
    );

    // 別の分類軸（年度・異軸間 AND）を追加すると 1 ページ目へ戻る
    await yearGroup.getByRole("button", { name: "2025年度" }).click();
    await expectSearchParams(page, { field: "bridge,river", year: "2025" });
    await expect(page.getByRole("status")).toHaveText(
      "4件中 1〜4件を表示（全14件・1 / 1ページ）",
    );

    // リセットボタンで初期状態に戻る
    const searchRegion = page.getByRole("search", {
      name: "業務データの検索と絞り込み",
    });
    await searchRegion.getByRole("button", { name: "条件をリセット" }).click();
    await expectSearchParams(page, {});
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 1〜5件を表示（1 / 3ページ）",
    );

    // 未送信の入力は分類操作やページ送りでは確定されない（フォーム送信型の一貫性）
    const searchInput = searchRegion.getByRole("searchbox", {
      name: "フリーワード検索",
    });
    await searchInput.fill("設計");
    await yearGroup.getByRole("button", { name: "2025年度" }).click();
    await expectSearchParams(page, { year: "2025" });
    await expect(page.getByRole("status")).toHaveText(
      "6件中 1〜5件を表示（全14件・1 / 2ページ）",
    );
    await expect(searchInput).toHaveValue("");

    await searchInput.fill("未送信の語");
    await pagination.getByRole("button", { name: "2ページ目" }).click();
    await expectSearchParams(page, { year: "2025", page: "2" });
    await expect(page.getByRole("status")).toHaveText(
      "6件中 6〜6件を表示（全14件・2 / 2ページ）",
    );
    await expect(searchInput).toHaveValue("");

    await searchRegion.getByRole("button", { name: "条件をリセット" }).click();
    await expectSearchParams(page, {});

    // フリーワード検索（検索ボタンクリック）と 2 ページ目への遷移
    await searchInput.fill("設計");
    await searchRegion.getByRole("button", { name: "検索" }).click();
    await expectSearchParams(page, { q: "設計" });
    await expect(page.getByRole("status")).toHaveText(
      "6件中 1〜5件を表示（全14件・1 / 2ページ）",
    );

    await pagination.getByRole("button", { name: "2ページ目" }).click();
    await expectSearchParams(page, { q: "設計", page: "2" });
    await expect(page.getByRole("status")).toHaveText(
      "6件中 6〜6件を表示（全14件・2 / 2ページ）",
    );

    // フリーワード変更＋Enter 送信で 1 ページ目へ戻る
    await searchInput.fill("点検");
    await searchInput.press("Enter");
    await expectSearchParams(page, { q: "点検" });
    await expect(page.getByRole("status")).toHaveText(
      "3件中 1〜3件を表示（全14件・1 / 1ページ）",
    );

    // 0 件状態と 0 件枠内リセット導線（リセット後は検索入力欄へフォーカス移動）
    await searchRegion.getByRole("button", { name: "条件をリセット" }).click();
    await expectSearchParams(page, {});
    await fieldGroup.getByRole("button", { name: "都市計画" }).click();
    await expectSearchParams(page, { field: "urban" });
    await yearGroup.getByRole("button", { name: "2023年度" }).click();
    await expectSearchParams(page, { field: "urban", year: "2023" });
    await expect(page.getByRole("status")).toHaveText(
      "該当するデータはありません（全14件中 0件）",
    );
    await expect(tableRegion).toHaveCount(0);

    const resetButtons = page
      .getByRole("button", { name: "条件をリセット" })
      .filter({ visible: true });
    await expect(resetButtons).toHaveCount(2);
    await resetButtons.nth(1).click();
    await expectSearchParams(page, {});
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 1〜5件を表示（1 / 3ページ）",
    );
    await expect(searchInput).toBeFocused();

    monitor.expectNoErrors("search-demo-core-flow");
  });

  test("リロード保持・戻る／進む・下書き同期・同一条件再送信と連続トグルでの重複履歴抑止", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto(DEMO_ROUTE);
    await waitForPageReady(page, DEMO_ROUTE);

    const searchRegion = page.getByRole("search", {
      name: "業務データの検索と絞り込み",
    });
    const searchInput = searchRegion.getByRole("searchbox", {
      name: "フリーワード検索",
    });
    const searchSubmit = searchRegion.getByRole("button", { name: "検索" });
    const resetButton = searchRegion.getByRole("button", {
      name: "条件をリセット",
    });
    const fieldGroup = page.getByRole("group", { name: "分野" });
    const yearGroup = page.getByRole("group", { name: "年度" });
    const pagination = page.getByRole("navigation", {
      name: "検索結果のページ送り",
    });

    // 初期状態でのリセット押下・空欄検索再送信は履歴を増やさない（次遷移後の増分が 1 であることを検証）
    const initialHistoryLength = await page.evaluate(
      () => window.history.length,
    );
    await resetButton.click();
    await searchSubmit.click();

    // 履歴 1: 初期状態 → 履歴 2: 2025年度
    await yearGroup.getByRole("button", { name: "2025年度" }).click();
    await expectSearchParams(page, { year: "2025" });
    expect(await page.evaluate(() => window.history.length)).toBe(
      initialHistoryLength + 1,
    );

    // 履歴 3: 2025年度・2ページ目
    await pagination.getByRole("button", { name: "2ページ目" }).click();
    await expectSearchParams(page, { year: "2025", page: "2" });

    // 2 ページ目で未送信入力があっても現在ページの再クリックでは下書きが消えず、履歴も増えない
    await searchInput.fill("未送信のまま保持");
    await pagination.getByRole("button", { name: "2ページ目" }).click();
    await expect(searchInput).toHaveValue("未送信のまま保持");
    await searchInput.fill("");

    // 同一検索語再送信しても 2 ページ目を維持し履歴を増やさない
    await searchSubmit.click();
    await expectSearchParams(page, { year: "2025", page: "2" });
    await expect(page.getByRole("status")).toHaveText(
      "6件中 6〜6件を表示（全14件・2 / 2ページ）",
    );

    // リロードしても条件とページが保持される
    await page.reload();
    await waitForPageReady(page, DEMO_ROUTE);
    await expectSearchParams(page, { year: "2025", page: "2" });
    await expect(
      yearGroup.getByRole("button", { name: "2025年度" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText(
      "6件中 6〜6件を表示（全14件・2 / 2ページ）",
    );

    // 履歴 4: 検索語「設計」を確定（2 ページ目で「設計」検索後に 2 ページ目へ移る場合も回帰検証）
    await searchInput.fill("設計");
    await searchSubmit.click();
    await expectSearchParams(page, { q: "設計", year: "2025" });

    // 同一検索語（前後空白のみ違い含む）の再送信では履歴を増やさない
    await searchInput.fill(" 設計 ");
    await searchSubmit.click();
    await expect(searchInput).toHaveValue("設計");

    // 履歴 5: さらに分野を追加（履歴 4 が重複していないことを次段の「戻る」回数で検証する）
    await fieldGroup.getByRole("button", { name: "橋梁・道路" }).click();
    await expectSearchParams(page, {
      q: "設計",
      field: "bridge",
      year: "2025",
    });

    // 履歴 5 → 履歴 4 → 履歴 3 → 履歴 2 → 履歴 1 を重複なしで 1 回ずつ戻れる
    await searchInput.fill("未確定の下書き");
    await page.goBack();
    await expectSearchParams(page, { q: "設計", year: "2025" });
    await expect(searchInput).toHaveValue("設計");

    await searchInput.fill("別画面の未確定下書き");
    await page.goBack();
    await expectSearchParams(page, { year: "2025", page: "2" });
    await expect(searchInput).toHaveValue("");

    await page.goBack();
    await expectSearchParams(page, { year: "2025" });
    await expect(searchInput).toHaveValue("");

    await page.goBack();
    await expectSearchParams(page, {});
    await expect(searchInput).toHaveValue("");

    // 「進む」で順次復帰し、入力欄の下書きも同期される
    await page.goForward();
    await expectSearchParams(page, { year: "2025" });
    await page.goForward();
    await expectSearchParams(page, { year: "2025", page: "2" });
    await page.goForward();
    await expectSearchParams(page, { q: "設計", year: "2025" });
    await expect(searchInput).toHaveValue("設計");

    // 2 ページ目での同一検索語再送信でもページが 1 に戻らず履歴も増えない
    await page.goto(`${DEMO_ROUTE}?q=%E8%A8%AD%E8%A8%88&page=2`);
    await waitForPageReady(page, `${DEMO_ROUTE}?q=設計&page=2`);
    await searchSubmit.click();
    await expectSearchParams(page, { q: "設計", page: "2" });
    await expect(page.getByRole("status")).toHaveText(
      "6件中 6〜6件を表示（全14件・2 / 2ページ）",
    );
    await pagination.getByRole("button", { name: "1ページ目" }).click();
    await expectSearchParams(page, { q: "設計" });
    await page.goBack();
    await expectSearchParams(page, { q: "設計", page: "2" });

    // 短時間の連続トグル（bridge → bridge,river → bridge）でも同一 URL を連続 push せず、
    // 反映待ち中に入力した下書きが上書きされず、戻る時に履歴の条件へ同期される
    await page.goto(DEMO_ROUTE);
    await waitForPageReady(page, DEMO_ROUTE);
    await fieldGroup.getByRole("button", { name: "橋梁・道路" }).click();
    await expectSearchParams(page, { field: "bridge" });

    const historyLenBeforeToggle = await page.evaluate(
      () => window.history.length,
    );
    const riverButton = fieldGroup.getByRole("button", { name: "河川・防災" });
    await riverButton.click();
    await riverButton.click();
    await searchInput.fill("反映待ち中の下書き");
    await expect(riverButton).toHaveAttribute("aria-pressed", "false");
    await expect
      .poll(() => page.evaluate(() => window.history.length))
      .toBe(historyLenBeforeToggle + 2);
    await expectSearchParams(page, { field: "bridge" });
    await expect(searchInput).toHaveValue("反映待ち中の下書き");

    await page.goBack();
    await expectSearchParams(page, { field: "bridge,river" });
    await expect(searchInput).toHaveValue("");
    await page.goBack();
    await expectSearchParams(page, { field: "bridge" });
    await page.goBack();
    await expectSearchParams(page, {});

    monitor.expectNoErrors("search-demo-history-and-reload");
  });

  test("不正な URL パラメータと範囲外ページ番号が正規化され、クランプ後の再送信・前後移動が正しく動く", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);

    // 不正値・重複・順不同・範囲外ページの組み合わせ
    const dirtyUrl = `${DEMO_ROUTE}?field=urban,invalid,bridge,urban&year=2023,1999,2025,2023&page=99`;
    await page.goto(dirtyUrl);
    await waitForPageReady(page, dirtyUrl);

    const fieldGroup = page.getByRole("group", { name: "分野" });
    const yearGroup = page.getByRole("group", { name: "年度" });
    await expect(
      fieldGroup.getByRole("button", { name: "橋梁・道路" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      fieldGroup.getByRole("button", { name: "都市計画" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      fieldGroup.getByRole("button", { name: "河川・防災" }),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(
      yearGroup.getByRole("button", { name: "2025年度" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      yearGroup.getByRole("button", { name: "2023年度" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toHaveText(
      "4件中 1〜4件を表示（全14件・1 / 1ページ）",
    );

    // 範囲外ページ ?page=99 は最終ページ（3）にクランプされ、3 再押下・空欄再送信では履歴を増やさず「前へ」で 2 へ移る
    await page.goto(DEMO_ROUTE);
    await waitForPageReady(page, DEMO_ROUTE);
    await page.goto(`${DEMO_ROUTE}?page=99`);
    await waitForPageReady(page, `${DEMO_ROUTE}?page=99`);
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 11〜14件を表示（3 / 3ページ）",
    );
    const searchRegion = page.getByRole("search", {
      name: "業務データの検索と絞り込み",
    });
    const pagination = page.getByRole("navigation", {
      name: "検索結果のページ送り",
    });
    await expect(
      pagination.getByRole("button", { name: "3ページ目" }),
    ).toHaveAttribute("aria-current", "page");

    await pagination.getByRole("button", { name: "3ページ目" }).click();
    await searchRegion.getByRole("button", { name: "検索" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 11〜14件を表示（3 / 3ページ）",
    );

    await pagination.getByRole("button", { name: "前へ" }).click();
    await expectSearchParams(page, { page: "2" });
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 6〜10件を表示（2 / 3ページ）",
    );

    // 1 回戻ると ?page=99、さらにもう 1 回戻ると初期状態（重複 push がない裏取り）
    await page.goBack();
    await expectSearchParams(page, { page: "99" });
    await page.goBack();
    await expectSearchParams(page, {});

    // 後続文字付きなど厳格検証で不正なページ番号は 1 ページ目扱いになる
    await page.goto(`${DEMO_ROUTE}?page=2abc`);
    await waitForPageReady(page, `${DEMO_ROUTE}?page=2abc`);
    await expect(page.getByRole("status")).toHaveText(
      "全14件中 1〜5件を表示（1 / 3ページ）",
    );

    monitor.expectNoErrors("search-demo-invalid-params");
  });

  test("キーボードのみで検索・複数分類・ページ送り・リセットを操作でき、フォーカスを失わない", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.goto(DEMO_ROUTE);
    await waitForPageReady(page, DEMO_ROUTE);

    const searchRegion = page.getByRole("search", {
      name: "業務データの検索と絞り込み",
    });
    const searchInput = searchRegion.getByRole("searchbox", {
      name: "フリーワード検索",
    });
    const resetButton = searchRegion.getByRole("button", {
      name: "条件をリセット",
    });
    const fieldGroup = page.getByRole("group", { name: "分野" });
    const bridgeButton = fieldGroup.getByRole("button", { name: "橋梁・道路" });
    const riverButton = fieldGroup.getByRole("button", { name: "河川・防災" });

    // Enter 送信後も入力欄のフォーカスが維持される
    await tabUntilFocused(page, searchInput);
    await page.keyboard.type("設計");
    await page.keyboard.press("Enter");
    await expectSearchParams(page, { q: "設計" });
    await expect(searchInput).toBeFocused();

    // リセット実行後もリセットボタンのフォーカスが維持される
    await tabUntilFocused(page, resetButton, 10);
    await page.keyboard.press("Enter");
    await expectSearchParams(page, {});
    await expect(resetButton).toBeFocused();

    // 矢印移動と Space で複数分類を選択できる
    await tabUntilFocused(page, bridgeButton, 10);
    await page.keyboard.press("Space");
    await expectSearchParams(page, { field: "bridge" });
    await expect(bridgeButton).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("ArrowRight");
    await expect(riverButton).toBeFocused();
    await page.keyboard.press("Space");
    await expectSearchParams(page, { field: "bridge,river" });
    await expect(bridgeButton).toHaveAttribute("aria-pressed", "true");
    await expect(riverButton).toHaveAttribute("aria-pressed", "true");

    // 最終ページへ到達して「次へ」が aria-disabled="true" になってもフォーカスを失わない
    const pagination = page.getByRole("navigation", {
      name: "検索結果のページ送り",
    });
    const nextButton = pagination.getByRole("button", { name: "次へ" });
    await tabUntilFocused(page, nextButton, 15);
    await page.keyboard.press("Enter");
    await expectSearchParams(page, { field: "bridge,river", page: "2" });
    await expect(nextButton).toHaveAttribute("aria-disabled", "true");
    await expect(nextButton).toBeFocused();

    monitor.expectNoErrors("search-demo-keyboard");
  });

  test("狭幅（320 / 640 / 720px）で横スクロール案内が表示され、表枠内のみキーボード横スクロールでき、768px 以上で収まる", async ({
    page,
  }) => {
    const monitor = attachErrorMonitor(page);
    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto(DEMO_ROUTE);
    await waitForPageReady(page, DEMO_ROUTE);

    const scrollHint = page.getByText("表は左右にスクロールできます。");
    const tableRegion = page.getByRole("region", { name: /検索結果一覧表/ });
    await expect(tableRegion).toHaveAttribute("tabindex", "0");

    // 横スクロールが必要な 320 / 640 / 720px で案内が表示され、ページ自体ははみ出さない
    for (const width of [320, 640, 720] as const) {
      await page.setViewportSize({ width, height: 812 });
      await expect(scrollHint).toBeVisible();

      const docMetrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      const tableMetrics = await tableRegion.evaluate((element) => ({
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        overflowX: window.getComputedStyle(element).overflowX,
      }));

      expect(docMetrics.scrollWidth, `width=${width}`).toBeLessThanOrEqual(
        docMetrics.clientWidth,
      );
      expect(tableMetrics.scrollWidth, `width=${width}`).toBeGreaterThan(
        tableMetrics.clientWidth,
      );
      expect(["auto", "scroll"]).toContain(tableMetrics.overflowX);
    }

    // 768px（md）では表が枠内に収まり、案内は非表示になる
    await page.setViewportSize({ width: 768, height: 812 });
    await expect(scrollHint).toBeHidden();
    const mdTableMetrics = await tableRegion.evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    expect(mdTableMetrics.scrollWidth).toBeLessThanOrEqual(
      mdTableMetrics.clientWidth,
    );

    // 320px に戻し、業務名が初期表示された状態からキーボードの右矢印で表枠内のみ横スクロールできる
    await page.setViewportSize({ width: 320, height: 812 });
    const nameHeaderBox = await tableRegion
      .locator("thead th")
      .first()
      .boundingBox();
    expect(nameHeaderBox).not.toBeNull();
    expect(nameHeaderBox?.x ?? 999).toBeLessThan(120);

    await tableRegion.focus();
    await expect(tableRegion).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(() => tableRegion.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);

    monitor.expectNoErrors("search-demo-mobile-scroll");
  });

  test("クエリ付き /works/sample-company-a?... でも生 HTML・DOM ともに canonical が /works/sample-company-a になる", async ({
    page,
    request,
  }) => {
    const queryUrl = `${DEMO_ROUTE}?q=%E8%A8%AD%E8%A8%88&field=bridge&year=2025&page=2`;
    const expectedCanonical = `${site.url}${DEMO_ROUTE}`;

    const rawResponse = await request.get(queryUrl, { maxRedirects: 0 });
    expect(rawResponse.status()).toBe(200);
    const rawHtml = await rawResponse.text();
    const rawCanonicals = await page.evaluate((html: string) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      return Array.from(doc.head.querySelectorAll('link[rel="canonical"]')).map(
        (el) => el.getAttribute("href") ?? "",
      );
    }, rawHtml);
    expect(rawCanonicals).toEqual([expectedCanonical]);

    await page.goto(queryUrl);
    await waitForPageReady(page, queryUrl);
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      "href",
      expectedCanonical,
    );
  });

  test.describe("初期表示・絞り込み中・0 件状態の明暗 axe WCAG 2.2 AA 検査", () => {
    test.use({ reducedMotion: "reduce" });

    for (const theme of ["light", "dark"] as const) {
      for (const viewport of AXE_VIEWPORTS) {
        test(`${theme} 配色・${viewport.label} で初期表示・絞り込み中・0 件状態の axe 違反と color-contrast 未判定が 0 件`, async ({
          page,
        }) => {
          await page.addInitScript((selectedTheme: string) => {
            window.localStorage.setItem("theme", selectedTheme);
          }, theme);
          await page.setViewportSize({
            width: viewport.width,
            height: viewport.height,
          });

          const states = [
            {
              route: DEMO_ROUTE,
              expectedStatus: "全14件中 1〜5件を表示（1 / 3ページ）",
            },
            {
              route: `${DEMO_ROUTE}?field=bridge,river&page=2`,
              expectedStatus: "8件中 6〜8件を表示（全14件・2 / 2ページ）",
            },
            {
              route: `${DEMO_ROUTE}?field=urban&year=2023`,
              expectedStatus: "該当するデータはありません（全14件中 0件）",
            },
          ] as const;

          for (const { route, expectedStatus } of states) {
            const response = await page.goto(route);
            expect(response?.status()).toBe(200);
            await waitForPageReady(page, route);
            await expect(page.getByRole("status")).toHaveText(expectedStatus);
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
            expect(
              results.incomplete.filter((rule) => rule.id === "color-contrast"),
              `${route} (${theme}, ${viewport.label}) の color-contrast 未判定`,
            ).toEqual([]);
          }
        });
      }
    }
  });
});
