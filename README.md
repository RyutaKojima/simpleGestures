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

## License (ライセンス)

The MIT License

## Style Guide(コーディング規約)

Google JavaScript Style Guide に準拠します。
英語：https://google.github.io/styleguide/jsguide.html
日本語：http://www38.atwiki.jp/aias-jsstyleguide2/pages/1.html
