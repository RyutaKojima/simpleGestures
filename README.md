![logo](src/img/icon_512.png)

<div>Icons made by <a href="https://www.flaticon.com/authors/freepik" title="Freepik">Freepik</a> from <a href="https://www.flaticon.com/" title="Flaticon">www.flaticon.com</a></div>

====

[![Build](https://github.com/RyutaKojima/simpleGestures/actions/workflows/build.yml/badge.svg)](https://github.com/RyutaKojima/simpleGestures/actions/workflows/build.yml)
[![Lint check CI](https://github.com/RyutaKojima/simpleGestures/actions/workflows/lint.yml/badge.svg)](https://github.com/RyutaKojima/simpleGestures/actions/workflows/lint.yml)
[![E2E Test CI](https://github.com/RyutaKojima/simpleGestures/actions/workflows/e2e.yml/badge.svg)](https://github.com/RyutaKojima/simpleGestures/actions/workflows/e2e.yml)

# Overview (概要)

シンプルな動作とオプション設定を目指したGoogleChrome拡張機能のマウスジェスチャです。  
simpleGestures is GoogleChrome extension that adds a simple mouse gesture.

# Install (インストール)

[公開版をGoogleChromeにインストール](https://chrome.google.com/webstore/detail/simplegestures/flfminafiamnggnldfpilnfnmbgmiegn)

# For Developer (開発者向け)

## How to build

1. clone source

```bash
git clone git@github.com:RyutaKojima/simpleGestures.git
```

2. package install

```bash
pnpm install
```

3. Check Style Guide & Types

```bash
pnpm lint:all
pnpm spell-check
```

4. Unit Tests & Coverage

```bash
pnpm test
pnpm test:coverage
pnpm test:coverage:report
```

5. E2E Tests (Playwright / Chromium)

```bash
# 初回のみ
pnpm test:e2e:install

# 本番ビルドと実 Chromium での E2E テストを実行
pnpm test:e2e
```

6. Build

```bash
pnpm build:clean
```

## Implementation Notes (実装上の注意点)

### 右クリック（`contextmenu`）の OS 差とダブルクリック仕様

- Windows 環境では右クリック解放時（`mouseup` 後）に `contextmenu` イベントが発火しますが、Windows 以外の OS（macOS / Linux）では右クリック押下時（`mousedown` 側）に発火するため、マウスジェスチャの開始操作と衝突します。
- この OS 差を回避するため、macOS / Linux 環境では初回の `contextmenu` を抑止し、500ms 以内の右ダブルクリックでコンテキストメニューを開く仕様としています（Windows 環境ではジェスチャ成立時のみ抑止）。
- 関連ファイル: `src/js/app/content/content_handler.ts`、`src/js/app/platform.ts`、`src/js/app/content/handler.test.ts`
- マウスイベントやジェスチャ制御を改修する際は、両 OS でのイベント発火順序の違いを考慮してください。

### リンクの新規タブ遷移（`:visited` パーティショニングと OS 差）

- リンク URL 付きの `new_tab` / `new_tab_background` は、Chrome の `:visited` トリプルキー・パーティショニングで既読状態を反映させるため、Content Script 側の detached `<a>` クリックで開きます（リンク URL がない場合のみ Background にフォールバック）。
- バックグラウンド遷移時の修飾キーは macOS で `metaKey`、Windows / Linux で `ctrlKey` を使い分けています。
- 関連ファイル: `src/js/app/content/content_scripts.ts`、`src/js/app/platform.ts`

### セキュリティ・CSP・イベント検証

- 全 DOM イベントで `event.isTrusted` を検証し、Web ページからの合成イベントによる誤動作・乗っ取りを防いでいます。
- URL スキーム検証は `src/js/app/url.ts` に集約し、外部リンクは `http:` / `https:`、タブ生成は `http:` / `https:` / `chrome:` / `chrome-extension:` のみ許可しています。
- XSS / Prototype Pollution 対策として `innerHTML` を避け `textContent` を使用し、プロパティ存在確認には `Object.prototype.hasOwnProperty.call` を使用します。
- `src/manifest.json` の厳格な CSP により、オプション画面ではインラインスクリプト・インラインスタイルは使用できません。

### Manifest V3 Service Worker・Content Script の実行仕様

- Service Worker の状態揮発対策として、ページ遷移をまたぐ `nextMenuSkip` は `chrome.storage.session` に永続化しています。非同期で `sendResponse` を返す `chrome.runtime.onMessage` ハンドラは `return true` が必須です。
- Content Script は `all_frames: true` / `run_at: document_start` で注入されるため、iframe 内での動作や初期化時に `document.body` が未生成である可能性を考慮してください。
- 拡張機能更新後の `Extension context invalidated.` 発生時はリロード確認を 1 回だけ表示し、`Ctrl` キー押下中はジェスチャを無効化、`window.focus` 時にはキーボード・ジェスチャ状態をリセットします。
- OS 判定は Client Hints（`navigator.userAgentData.platform`）を優先し、高頻度イベント内での再解析を避けるため初期化時にキャッシュします（`src/js/app/platform.ts`）。
- 本番ビルド（`--mode production`）では `scripts/build.mjs` の設定により `console.*` が自動削除されます。

### ジェスチャ定義の追加・変更

- 全ジェスチャの定義は `src/js/app/gestures.ts` の `GESTURE_DEFINITIONS` が単一情報源です。
- `Option`（`src/js/app/domains/ValueObjects/option.ts`）および Content / Background アクションと型レベルで網羅性を担保しているため、追加・変更時はこれらを合わせて更新してください。

## License (ライセンス)

The MIT License

## Style Guide(コーディング規約)

Google JavaScript Style Guide に準拠します。
英語：https://google.github.io/styleguide/jsguide.html
日本語：http://www38.atwiki.jp/aias-jsstyleguide2/pages/1.html

実運用では `eslint.config.mjs`（`max-len: 100`、`max-lines-per-function: 60`、import / export / キーのアルファベット順ソート、`@typescript-eslint/no-floating-promises`）、Stylelint、および CSpell（`**/*.md` を含むスペルチェック）で検証しています。
CI では上記に加え、`pnpm audit --audit-level=high` と `pnpm test:coverage` も実行されます。
