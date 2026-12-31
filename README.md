# iraka

マークアップエンジニア Yuki のポートフォリオサイトです。  
https://iraka-dev.vercel.app

## 概要

Web 制作会社でのマークアップ・WordPress 組み込み・公開更新の実績と、個人開発の取り組みを紹介するポートフォリオサイトです。  
Next.js（App Router / Cache Components）と TypeScript を基盤とし、コンテンツは microCMS から取得しつつ、ローカル開発や自動テストでは架空の見本データだけで完結して動かせる構成にしています。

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

- **キャッシュ制御（[`lib/works/index.ts`](./lib/works/index.ts) / [`lib/works/cache.ts`](./lib/works/cache.ts)）**: `getWorks()` で Cache Components（`"use cache"`・`cacheTag("works")`・`cacheLife`）を使い、各公開ページと `/sitemap.xml` で検証済みデータを共有キャッシュします。
- **事前検証付き Webhook 再検証（microCMS 利用時・[`app/api/revalidate/route.ts`](./app/api/revalidate/route.ts) / [`lib/revalidate.ts`](./lib/revalidate.ts)）**: `x-microcms-signature` の HMAC-SHA256 署名（定数時間比較）とペイロードを確認したうえで、キャッシュを消す前に最新データの取得と Zod 検証を実行します。取得失敗（`502`）・検証失敗（`422`）時は、この Webhook によるキャッシュの無効化を行わず、有効な既存キャッシュを引き続き利用します。事前検証を通過してキャッシュを失効させた後、再生成時の取得や検証に失敗した場合はエラー応答になります。
- **下書きプレビュー（[`app/api/draft/route.ts`](./app/api/draft/route.ts) / [`app/api/draft/exit/route.ts`](./app/api/draft/exit/route.ts) / [`lib/draft.ts`](./lib/draft.ts)）**: `MICROCMS_PREVIEW_SECRET` の定数時間検証と対象実績データの事前取得・Zod 検証・HTML サニタイズに通った場合のみ Next.js の Draft Mode を有効化し、検証済み `id` から組み立てた内部パスへ遷移します。公開ページの完全静的出力（`ensureStatic = "navigation"`）を維持したまま、プレビュー中のみ共有キャッシュを迂回して下書きを表示し、同一オリジン検証付きの POST で終了します。
- **限定公開ページ（[`proxy.ts`](./proxy.ts) / [`app/sites/[key]/page.tsx`](./app/sites/%5Bkey%5D/page.tsx) / [`lib/sites/`](./lib/sites)）**: `SITES_PAGE_KEY` を Proxy 層とページ層の二重で定数時間検証し、未設定・形式違反・不一致時は HTTP `404` を返します。有効キー時も `await connection()` と `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate` で共有キャッシュへの保存を抑止し、`noindex, nofollow` と `Referrer-Policy: no-referrer` を付与します。
- **HTML サニタイズ（[`lib/rich-text.ts`](./lib/rich-text.ts)）**: リッチテキスト本文は許可リスト方式でサニタイズし、安全化済みの文字列だけを専用の描画部品へ渡します。
- **本番誤公開防止ガード（[`lib/content-source.ts`](./lib/content-source.ts)）**: `VERCEL_ENV === "production"` の本番環境では `CONTENT_SOURCE=microcms` および認証情報・Webhook シークレットが揃っていない場合にビルド・実行をエラーで停止します。

## ディレクトリ構成

| パス           | 役割                                                                                                                                                                     |
| :------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`         | App Router のページ（公開ページ・限定公開 `/sites/[key]`）、レイアウト、エラー・404 画面、`sitemap.ts`、`robots.ts`、OGP 画像・アイコン、`/api/revalidate`、`/api/draft` |
| `components/`  | 画面共通部品（プレビューバナー含む）、トップ・実績向け UI（検索デモ含む）、SVG 図、`ui/`（Base UI ベースの最小 UI 部品）                                                 |
| `lib/`         | サイト設定、microCMS クライアント、環境変数ガード、Zod スキーマ、HTML サニタイズ、Webhook / 下書き検証、限定公開サイト検証、検索デモ用ロジック、SEO ヘルパーと単体テスト |
| `proxy.ts`     | `/sites/[key]` 向けの事前合言葉検証（未設定・不一致時の HTTP 404 rewrite と抑止ヘッダー付与）                                                                            |
| `sample-data/` | ローカル開発・自動テスト用の架空の見本データ（`works.json`・`sites.json`）                                                                                               |
| `e2e/`         | Playwright と `@axe-core/playwright` による E2E・アクセシビリティ・レイアウト・SEO・下書きプレビュー・限定公開ページテスト                                               |

## セットアップと起動

Node.js 26 と npm を使用します（`mise` を使っている場合は [`mise.toml`](./mise.toml) のバージョンが自動で適用されます）。

```bash
npm install
npm run dev
```

環境変数を設定しなくても、架空の見本データ（`sample-data/works.json`・`sample-data/sites.json`）で起動します。  
microCMS のデータを使って確認したい場合や、ローカルで下書きプレビュー・限定公開ページの認証を確認したい場合のみ、既存の `.env.local` を上書きしないよう次のようにコピーして値を入力してください。

```bash
cp -n .env.example .env.local
```

## 環境変数

設定のひな形は [`.env.example`](./.env.example) を参照してください。必須条件は [`lib/content-source.ts`](./lib/content-source.ts)・[`lib/draft.ts`](./lib/draft.ts)・[`lib/sites/access.ts`](./lib/sites/access.ts) の実装に基づいています。

| 変数名                    | 役割                                                                                                                                                                                 | 必須になる条件                                                                                                                    |
| :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `CONTENT_SOURCE`          | データ取得元の切替（`"sample"` または `"microcms"`）。ローカル・CI・プレビュー環境で未設定（または前後空白を除いて空）のときは `"sample"` を使用。許容値以外の文字列は全環境でエラー | `VERCEL_ENV === "production"` の本番環境では `"microcms"` の指定が必須                                                            |
| `MICROCMS_SERVICE_DOMAIN` | microCMS のサービスドメイン（サブドメイン名のみ・半角英数字とハイフン）                                                                                                              | `CONTENT_SOURCE=microcms` のとき必須（本番環境を含む）                                                                            |
| `MICROCMS_API_KEY`        | microCMS のコンテンツ取得（GET）用 API キー（「下書きコンテンツの全取得」権限は不要。下書きプレビューは `draftKey` 指定の単体取得で動作）                                            | `CONTENT_SOURCE=microcms` のとき必須（本番環境を含む）                                                                            |
| `MICROCMS_WEBHOOK_SECRET` | `POST /api/revalidate` の HMAC-SHA256 署名検証に使うシークレット                                                                                                                     | `VERCEL_ENV === "production"` の本番環境、および `/api/revalidate` を利用するとき必須（未設定時は `503` を返却）                  |
| `MICROCMS_PREVIEW_SECRET` | `GET /api/draft` の認証シークレット（トリム後 `16〜256` 文字の半角英数字・`-`・`_`、32 文字以上の乱数を推奨）                                                                        | 下書きプレビューを利用するとき必須（未設定または形式違反時は `/api/draft` が `503` でフェイルクローズし、下書き取得も行われない） |
| `SITES_PAGE_KEY`          | `/sites/[key]` の合言葉（トリム後 `16〜256` 文字の半角英数字・`-`・`_`、32 文字以上の乱数を推奨）                                                                                    | `/sites/[key]` を有効にするとき必須（未設定・形式違反・不一致時はすべて `404` でフェイルクローズ）                                |

※ 本番判定は Vercel が自動付与する `VERCEL_ENV` で行います。`VERCEL_ENV === "production"` の環境では、上表の先頭 4 つ（`CONTENT_SOURCE=microcms`・`MICROCMS_SERVICE_DOMAIN`・`MICROCMS_API_KEY`・`MICROCMS_WEBHOOK_SECRET`）が揃わないとビルドまたは実行時にエラーで停止します。ホスティング先で環境変数を変更・削除した際は、反映のために再デプロイが必要です。`MICROCMS_PREVIEW_SECRET` の漏えい時などに発行済みのプレビューセッションも含めて即時失効させたい場合は、シークレットの変更に加えてビルドキャッシュを破棄して再デプロイしてください。また、`next dev` のリクエストログには `/api/draft` と `/sites` を出力しない設定（[`next.config.ts`](./next.config.ts)）にしていますが、ホスティング基盤側のアクセスログ等に URL が記録される場合があるため、ローカル検証には本番と異なるダミー値を使用してください。

## スクリプト・テスト

```bash
npm run check:ci    # Biome による Lint・フォーマット検査
npm run type-check  # Next.js 型生成 + TypeScript 型チェック
npm run test:run    # Vitest 単体テスト（スキーマ・サニタイズ・署名／シークレット検証・下書き・限定公開・sitemap 等）
npm run build       # 本番ビルド
npm run e2e         # Playwright + axe による E2E テスト
```

- **Playwright ブラウザの事前導入**: ローカルで初めて `npm run e2e` を実行する前に、Chromium を導入してください。

  ```bash
  npx playwright install chromium
  ```

  Linux 環境で OS 依存ライブラリもまとめて入れる場合は `npx playwright install --with-deps chromium` を実行します。
- **E2E の実行環境**: `npm run e2e` は [`playwright.config.ts`](./playwright.config.ts) により、`CONTENT_SOURCE=sample`・microCMS 接続変数を空・下書きプレビューと限定公開ページの検証用ダミー変数を固定値・`VERCEL_ENV` を空に固定したうえで本番ビルド（`.next`）を作り直して専用ポート（`127.0.0.1:3100`）で実行します。実行後はローカルの `.next` が見本データ向けのビルドで上書きされる点に留意してください。
- **アクセシビリティ検査の位置づけ**: E2E では `@axe-core/playwright` により、WCAG 2.2 AA 相当のタグ（`wcag2a`・`wcag2aa`・`wcag21a`・`wcag21aa`・`wcag22aa`）を対象とした自動検査で違反 0 件であることをライト／ダーク両配色・PC／狭幅モバイルの両幅で確認しています。あわせて、320〜1600px での横はみ出し、キーボード操作、200 / 404 / 308 応答、一覧絞り込みと検索デモの URL 状態・ページ送り・履歴操作、下書きプレビューの認証・バナー表示・終了、限定公開ページの合言葉認証・非露出、メタデータ・`/sitemap.xml`・`/robots.txt` を自動検証します。
