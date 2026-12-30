# iraka

マークアップエンジニア Yuki のポートフォリオサイトです。  
https://iraka-dev.vercel.app

## 概要

Web 制作会社でのマークアップ・WordPress 組み込み・公開更新の実績と、個人開発の取り組みを紹介するポートフォリオサイトです。  
Next.js（App Router / Cache Components）と TypeScript を基盤とし、実績コンテンツは microCMS から取得しつつ、ローカル開発や自動テストでは架空の見本データだけで完結して動かせる構成にしています。

## 主な技術スタック

| 役割                        | 採用技術                                                                                  | 採用理由                                                                                                           |
| :-------------------------- | :---------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| ランタイム / パッケージ管理 | Node.js 26（`mise.toml` で `26.15.1` 指定）/ npm                                          | Active LTS と標準ツールに揃え、ローカル・CI・デプロイ先で環境を統一するため                                        |
| フレームワーク / 言語       | Next.js 16（App Router / Cache Components / Turbopack）、React 19、TypeScript 7（strict） | ページを事前生成して高速に配信しつつ、タグ単位の再検証と型安全な実装を行うため                                     |
| スタイリング / UI           | Tailwind CSS 4、shadcn/ui（Base UI）、next-themes                                         | デザインの一貫性とキーボード操作性を保ち、ライト／ダーク配色を切り替えるため                                       |
| フォント / 日本語改行       | `next/font/google`（Noto Sans JP）、BudouX（サーバー側）                                  | 端末間で書体を統一し、見出しや短文が不自然な位置で改行されないようにするため                                       |
| CMS / 検証 / URL 状態       | `microcms-js-sdk`、Zod 4、`sanitize-html`、nuqs                                           | 外部データの型検証・HTML サニタイズで安全性を担保し、一覧絞り込みと詳細ページ内検索デモの条件を URL に保持するため |
| Lint / Format / Git フック  | Biome 2、Husky、lint-staged、commitlint                                                   | Lint と整形を高速に一元化し、コミット時の整形と Conventional Commits を徹底するため                                |
| テスト / CI / ホスティング  | Vitest、Playwright、`@axe-core/playwright`、GitHub Actions、Vercel                        | 単体テストと実ブラウザ E2E・アクセシビリティ自動検査を PR ごとに継続実行するため                                   |

## データ取得と再検証のしくみ

microCMS 利用時のキャッシュ更新と事前検証の流れは次のとおりです。

```text
[microCMS 利用時]
microCMS ──(Webhook: POST /api/revalidate)──> 署名検証 (HMAC-SHA256)
                                                  │
                                                  ▼
microCMS API ──(キャッシュ非経由で最新全件取得)──> Zod 検証 + HTML サニタイズ
                                                  │
                                       ┌──────────┴──────────┐
                                   失敗 (502 / 422)       成功 (200)
                                       │                     │
                                       ▼                     ▼
                     この Webhook ではキャッシュを       revalidateTag("works", { expire: 0 })
                     無効化せず有効な既存キャッシュ      → 次回アクセス時に最新データで再生成
                     を引き続き利用
```

- **キャッシュ制御（[`lib/works/index.ts`](./lib/works/index.ts) / [`lib/works/cache.ts`](./lib/works/cache.ts)）**: `getWorks()` で Cache Components（`"use cache"`・`cacheTag("works")`・`cacheLife`）を使い、各ページと `/sitemap.xml` で検証済みデータを共有キャッシュします。
- **事前検証付き Webhook 再検証（microCMS 利用時・[`app/api/revalidate/route.ts`](./app/api/revalidate/route.ts) / [`lib/revalidate.ts`](./lib/revalidate.ts)）**: `x-microcms-signature` の HMAC-SHA256 署名（定数時間比較）とペイロードを確認したうえで、キャッシュを消す前に最新データの取得と Zod 検証を実行します。取得失敗（`502`）・検証失敗（`422`）時は、この Webhook によるキャッシュの無効化を行わず、有効な既存キャッシュを引き続き利用します。事前検証を通過してキャッシュを失効させた後、再生成時の取得や検証に失敗した場合はエラー応答になります。
- **HTML サニタイズ（[`lib/rich-text.ts`](./lib/rich-text.ts)）**: リッチテキスト本文は許可リスト方式でサニタイズし、安全化済みの文字列だけを専用の描画部品へ渡します。
- **本番誤公開防止ガード（[`lib/content-source.ts`](./lib/content-source.ts)）**: `VERCEL_ENV === "production"` の本番環境では `CONTENT_SOURCE=microcms` および認証情報・Webhook シークレットが揃っていない場合にビルド・実行をエラーで停止します。

## ディレクトリ構成

| パス           | 役割                                                                                                                                         |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`         | App Router のページ、レイアウト、エラー・404 画面、`sitemap.ts`、`robots.ts`、OGP 画像・アイコン、`/api/revalidate`                          |
| `components/`  | 画面共通部品、トップ・実績向け UI（検索デモ含む）、SVG 図、`ui/`（Base UI ベースの最小 UI 部品）                                             |
| `lib/`         | サイト設定、microCMS クライアント、環境変数ガード、Zod スキーマ、HTML サニタイズ、Webhook 検証、検索デモ用ロジック、SEO ヘルパーと単体テスト |
| `sample-data/` | ローカル開発・自動テスト用の架空の見本データ（`works.json`）                                                                                 |
| `e2e/`         | Playwright と `@axe-core/playwright` による E2E・アクセシビリティ・レイアウト・SEO テスト                                                    |

## セットアップと起動

Node.js 26 と npm を使用します（`mise` を使っている場合は [`mise.toml`](./mise.toml) のバージョンが自動で適用されます）。

```bash
npm install
npm run dev
```

環境変数を設定しなくても、架空の見本データ（`sample-data/works.json`）で起動します。  
microCMS のデータを使って確認したい場合のみ、既存の `.env.local` を上書きしないよう次のようにコピーして値を入力してください。

```bash
cp -n .env.example .env.local
```

## 環境変数

設定のひな形は [`.env.example`](./.env.example) を参照してください。必須条件は [`lib/content-source.ts`](./lib/content-source.ts) の実装に基づいています。

| 変数名                    | 役割                                                                                                                                                                                 | 必須になる条件                                                                                                   |
| :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `CONTENT_SOURCE`          | データ取得元の切替（`"sample"` または `"microcms"`）。ローカル・CI・プレビュー環境で未設定（または前後空白を除いて空）のときは `"sample"` を使用。許容値以外の文字列は全環境でエラー | `VERCEL_ENV === "production"` の本番環境では `"microcms"` の指定が必須                                           |
| `MICROCMS_SERVICE_DOMAIN` | microCMS のサービスドメイン（サブドメイン名のみ・半角英数字とハイフン）                                                                                                              | `CONTENT_SOURCE=microcms` のとき必須（本番環境を含む）                                                           |
| `MICROCMS_API_KEY`        | microCMS の公開済みコンテンツ取得（GET）用 API キー                                                                                                                                  | `CONTENT_SOURCE=microcms` のとき必須（本番環境を含む）                                                           |
| `MICROCMS_WEBHOOK_SECRET` | `POST /api/revalidate` の HMAC-SHA256 署名検証に使うシークレット                                                                                                                     | `VERCEL_ENV === "production"` の本番環境、および `/api/revalidate` を利用するとき必須（未設定時は `503` を返却） |

※ 本番判定は Vercel が自動付与する `VERCEL_ENV` で行います。`VERCEL_ENV === "production"` の環境では、上記 4 つが揃わないとビルドまたは実行時にエラーで停止します。

## スクリプト・テスト

```bash
npm run check:ci    # Biome による Lint・フォーマット検査
npm run type-check  # Next.js 型生成 + TypeScript 型チェック
npm run test:run    # Vitest 単体テスト（スキーマ・サニタイズ・署名検証・sitemap 等）
npm run build       # 本番ビルド
npm run e2e         # Playwright + axe による E2E テスト
```

- **Playwright ブラウザの事前導入**: ローカルで初めて `npm run e2e` を実行する前に、Chromium を導入してください。

  ```bash
  npx playwright install chromium
  ```

  Linux 環境で OS 依存ライブラリもまとめて入れる場合は `npx playwright install --with-deps chromium` を実行します。
- **E2E の実行環境**: `npm run e2e` は [`playwright.config.ts`](./playwright.config.ts) により、`CONTENT_SOURCE=sample`・microCMS 関連の環境変数および `VERCEL_ENV` を空に固定したうえで本番ビルド（`.next`）を作り直して専用ポート（`127.0.0.1:3100`）で実行します。実行後はローカルの `.next` が見本データ向けのビルドで上書きされる点に留意してください。
- **アクセシビリティ検査の位置づけ**: E2E では `@axe-core/playwright` により、WCAG 2.2 AA 相当のタグ（`wcag2a`・`wcag2aa`・`wcag21a`・`wcag21aa`・`wcag22aa`）を対象とした自動検査で違反 0 件であることをライト／ダーク両配色・PC／狭幅モバイルの両幅で確認しています。あわせて、320〜1600px での横はみ出し、キーボード操作、200 / 404 / 308 応答、一覧絞り込みと検索デモの URL 状態・ページ送り・履歴操作、メタデータ・`/sitemap.xml`・`/robots.txt` を自動検証します。
