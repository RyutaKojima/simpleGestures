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

## License (ライセンス)

The MIT License

## Style Guide(コーディング規約)

Google JavaScript Style Guide に準拠します。
英語：https://google.github.io/styleguide/jsguide.html
日本語：http://www38.atwiki.jp/aias-jsstyleguide2/pages/1.html
