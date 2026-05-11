# test-portfolio 設計メモ

> このドキュメントは既存ポートフォリオ（`yuki546/test-portfolio`）を自分の言葉で整理したもの。
> iraka-dev のリメイク時の設計判断の根拠として使う。
> 面接で「ポートフォリオの設計を説明してください」と聞かれたときの準備も兼ねている。

---

## 1. ページ・ルーティング構造

| URL           | ファイル                  | 役割                                   |
| ------------- | ------------------------- | -------------------------------------- |
| `/`           | `app/page.tsx`            | ホーム。最新Works を最大3件表示        |
| `/works`      | `app/works/page.tsx`      | Works一覧。5件ずつページネーション付き |
| `/works/[id]` | `app/works/[id]/page.tsx` | Works詳細。microCMSの記事1件を表示     |
| `/about`      | `app/about/page.tsx`      | 自己紹介ページ（現状は内容薄め）       |
| `/*`          | `app/not-found.tsx`       | 404ページ                              |

### レイアウト構造（`app/layout.tsx`）

```
<html lang="en">        ← 本来は "ja" にすべき
  <body>
    <MobileNavProvider> ← モバイルナビの開閉状態をここで管理
      <div>             ← grid: grid-rows-[auto_1fr]、全体をvh固定
        <Header />
        <main>          ← ここだけスクロール可能
          <div>         ← 2カラム: [コンテンツ | Sidebar]
            {children}
          </div>
          <Footer />
        </main>
      </div>
    </MobileNavProvider>
  </body>
</html>
```

スクロールを `<main>` 要素に閉じ込めることで、HeaderがStickyにならなくても常に画面上部に固定されて見える設計になっている。

---

## 2. コンポーネント一覧と責務

### `Header`（`components/Header.tsx`）

- `"use client"` — `useMobileNav()` フックを使うため
- デスクトップ: `NAV_ITEMS` をループしてナビリンクを表示
- モバイル: ハンバーガーボタンを表示し、クリックで `openMobileNav()` を呼ぶだけ
- ロゴテキストが `"My Portfolio"` のままで未更新

### `MobileNavContext`（`components/providers/MobileNavContext.tsx`）

- `isMobileNavOpen` の状態（`useState`）と `open/close` 関数を Context で提供
- Providerの中で `<MobileNav>` と `<BlurBackDrop>` を直接レンダリングしている
  - これによりモバイルナビ関連のUI・ロジックをこのファイルに集約できている
  - ただし Context が「状態管理」以上の責務（UIレンダリング）を持っている点は議論がある

### `MobileNav`（`components/mobileNav.tsx`）

- `isOpen` と `onClose` を props で受け取るプレゼンテーショナルなコンポーネント
- モバイルでは画面下から、sm以上では右側からスライドインするアニメーション
- **問題:** Sidebarとプロフィール情報（画像・SNSリンク・名前・肩書・説明文）が重複

### `Sidebar`（`components/Sidebar.tsx`）

- サーバーコンポーネント（`"use client"` なし）
- プロフィール画像・GitHub/XへのSNSリンク・名前・肩書・説明文を表示
- md以上の画面幅でのみ表示（`md:block`）
- **問題:** MobileNavと同じプロフィール情報が重複している

### `TooltipIcon`（`components/TooltipIcon.tsx`）

- アイコン + ツールチップの独自実装（Radix UIは未使用）
- CSSの `peer` / `peer-hover:` を使って、ホバー時にラベルを表示
- `href` が渡されれば外部リンク、なければリンクなしで表示
- **問題:** `focus` イベントに対応していないためキーボード操作でツールチップが出ない（a11y上の問題）

### `BlurBackDrop`（`components/BlurBackDrop.tsx`）

- モバイルナビ表示時に背景をぼかすオーバーレイ
- `className` で `opacity-0` / `opacity-100` を切り替えて表示制御
- `children` プロップがあるが、現在どこからも渡されていない（未使用）

### `Pagination`（`components/pagination.tsx`）

- `totalCount` と `currentPage` を受け取り、ページ数分の番号ボタンを表示
- shadcn の `Button` コンポーネントを使っている（サイト内でshadcnを実際に使っている唯一の場所）
- 前へ/次へボタンは無く、番号のみ

### `Footer`（`components/Footer.tsx`）

- 最小限の構成。著作権表示のみ
- `new Date().getFullYear()` で年を動的に生成している
- テキストが `"My Portfolio"` のままで未更新

---

## 3. データフロー（microCMS連携）

### microCMSクライアント（`libs/microcms.ts`）

環境変数のバリデーション → クライアント初期化 → 型定義 → API関数、の順で1ファイルにまとまっている。

**エラーハンドリングのパターン:**

```ts
const data = await client.getListDetail(...).catch(notFound);
```

APIがエラーを返したら自動で404ページに飛ばす。try-catchを書かずに済む。

### Workのスキーマ（`work` エンドポイント）

| フィールド名  | 型                                    | 使用箇所                                               |
| ------------- | ------------------------------------- | ------------------------------------------------------ |
| `id`          | string（自動）                        | URL（`/works/[id]`）、Reactの `key`                    |
| `title`       | string                                | 一覧カード、詳細ヘッダー                               |
| `eyecatch`    | MicroCMSImage（url/alt/width/height） | 一覧カード、詳細アイキャッチ                           |
| `publishedAt` | string（自動）                        | 一覧カード、詳細ヘッダー                               |
| `category`    | Category[]（参照）                    | 一覧カード、詳細ヘッダー                               |
| `tech_stack`  | string[]                              | 一覧カードのホバー時バッジ、詳細のTech Stackセクション |
| `links`       | Link[]（繰り返し）                    | 詳細のLinksセクション                                  |
| `overview`    | string                                | 一覧カードの説明文                                     |
| `content`     | string（リッチテキスト/HTML）         | 詳細のコンテンツ本文                                   |

### 各ページのデータ取得方法

- **ホーム（`app/page.tsx`）:** `client.getList()` を直接呼んで最新3件を取得。`fields` クエリで必要なフィールドだけを指定している
- **Works一覧（`app/works/page.tsx`）:** `client.getList()` を直接呼び、`limit` と `offset` でページネーション
- **Works詳細（`app/works/[id]/page.tsx`）:** `getWorkDetail(id)` を呼ぶ。`generateStaticParams` でビルド時に全記事のIDを取得し静的生成

---

## 4. lib/ の役割

| ファイル           | 役割                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------ |
| `lib/constants.ts` | 数値定数（`worksLimit: 5`、`homeWorksLimit: 3`）                                     |
| `lib/utils.ts`     | `cn()` ヘルパー（clsx + tailwind-merge）と `NAV_ITEMS`                               |
| `lib/markdown.ts`  | `formatRichText()` — cheerio + highlight.js でコードブロックをシンタックスハイライト |
| `libs/microcms.ts` | microCMSクライアント、型定義、APIラッパー関数                                        |

`lib/` と `libs/` が2つ存在しているのは整理されていない。

---

## 5. 良かった点

**スクロール設計が考えられている**
`overflow-hidden` を外側に置き、`<main>` だけをスクロール可能にすることで、Headerが常に画面上部に見える設計になっている。単純なsticky以外の方法でヘッダーを固定できている。

**`generateStaticParams` を使っている**
詳細ページでビルド時に全記事IDを取得して静的生成している。リクエストのたびにAPIを叩かずに済む。

**`.catch(notFound)` パターン**
try-catchを書かずにAPIエラー時を404に飛ばせる。短くて読みやすい。

**microCMSの `fields` クエリで取得フィールドを絞っている**
一覧ページでは詳細のコンテンツ本文（`content`）を取得しないようにしており、レスポンスが軽い。

**`MobileNavContext` が開閉ロジックとUIを集約している**
Context Provider の中でモバイルナビとオーバーレイを直接レンダリングすることで、`layout.tsx` を汚さずにモバイルナビを管理できている。

---

## 6. 変えたい点と理由

### 重複・分散の解消

**`formatDate` 関数が3ファイルに重複**
`app/page.tsx`、`app/works/page.tsx`、`app/works/[id]/page.tsx` に完全に同じコードがある。→ `lib/date.ts` に1つにまとめる。

**WorkCardのJSXがホームとWorks一覧でコピペ**
微妙な差異（`stripHtml` の有無）はあるが、基本的に同じUIが2箇所に書かれている。→ `components/WorkCard.tsx` を作って共通化する。

**プロフィール情報が `Sidebar` と `MobileNav` に重複**
画像URL・SNSリンク・名前・肩書・説明文がベタ書きで2ファイルに存在する。→ `components/ProfileCard.tsx` などを切り出して共通化する。

**`lib/` と `libs/` が両方存在する**
`lib/markdown.ts`, `lib/utils.ts`, `lib/constants.ts` と `libs/microcms.ts` に分かれている。→ `lib/` に統一する。

**アイコンライブラリが2つ（`lucide-react` と `react-icons`）**
`lucide-react` は `Header`、ページ等で使用。`react-icons` は `Sidebar` と `MobileNav` の SiGithub、SiX でのみ使用。→ `lucide-react` に統一する。lucide はブランドロゴを公式に追加しない方針のため、GitHubとXのアイコンはSVGを直書きしたコンポーネントを `components/icons/` に置いて対応する。これにより `react-icons` 依存をなくせる。

### 設定ミス・抜け漏れの修正

- `<html lang="en">` → `lang="ja"` に変更
- `metadata` の `title` と `description` が `"test-portfolio"` のまま → 正しい値に更新
- 各ページの `generateMetadata` が未設定 → OGP含めて設定する
- `app/error.tsx`、`app/loading.tsx` がない → 追加する
- サイトマップ・robots.txtがない → `app/sitemap.ts`、`app/robots.ts` を追加する

### アクセシビリティの改善

**`TooltipIcon` がキーボード非対応**
`peer-hover:` で実装しているためマウスホバーでしかツールチップが出ない。→ Radix UIの `Tooltip`（shadcn経由で導入済み）に置き換える。

**`<h1>` の乱用**
`app/page.tsx` や `app/works/page.tsx` でカード内のタイトルに `<h1>` を使っている箇所がある。ページに `<h1>` は1つが原則。→ 適切なヘッダーレベルに修正する。

### コンテンツの充実

- About ページが3行程度で情報量が少ない → 経歴タイムライン・スキルセット・転職動機を追加
- 各Worksの記事に「課題・アプローチ・学び」の構造がない → microCMSの記事をリライトする

---

_作成日: 2026年5月_
