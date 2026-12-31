import { defineConfig, devices } from "@playwright/test";
import { E2E_PREVIEW_SECRET, E2E_SITES_PAGE_KEY } from "./e2e/constants";

const PORT = 3100;
const BASE_URL = `http://127.0.0.1:${PORT}`;

/** 本番ビルドを見本データ専用環境で起動し、画面の挙動・アクセシビリティを検証する */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npx --no-install next build && npx --no-install next start --hostname 127.0.0.1 --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      NODE_ENV: "production",
      VERCEL_ENV: "",
      CONTENT_SOURCE: "sample",
      MICROCMS_SERVICE_DOMAIN: "",
      MICROCMS_API_KEY: "",
      MICROCMS_WEBHOOK_SECRET: "",
      MICROCMS_PREVIEW_SECRET: E2E_PREVIEW_SECRET,
      SITES_PAGE_KEY: E2E_SITES_PAGE_KEY,
    },
  },
});
