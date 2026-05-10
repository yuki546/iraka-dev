# iraka-dev

個人ポートフォリオサイト

![CI](https://github.com/yuki546/iraka-dev/actions/workflows/ci.yml/badge.svg)

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CS v4
- **UI Components:** shadcn/ui
- **CMS:** microCMS
- **Deploy:** Vercel

## Getting Started

`.env.local` をルートに作成し、以下を設定してください:

```bash
MICROCMS_SERVICE_DOMAIN=your-service-domain
MISCROCMS_API_KEY=your-api-key
```

```bash
pnpm install
pnpm dev
```

## Scripts

| コマンド          | 内容                 |
| ----------------- | -------------------- |
| `pnpm dev`        | 開発サーバー起動     |
| `pnpm build`      | プロダクションビルド |
| `pnpm lint`       | ESLint               |
| `pnpm type-check` | 型チェック           |
| `pnpm test`       | テスト (watch mode)  |
| `pnpm test:run`   | テスト (1回実行)     |
