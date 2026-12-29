# AGENTS.md

## 1. 役割と基本原則 (Role & Core Principles)
あなたは本リポジトリでタスクを実行する自律型コーディングエージェント（Jules）です。
指示されたタスクに対し、既存のアーキテクチャ・命名規則・コーディング規約を尊重した上で、最小限かつ安全な変更を行い、検証済みのPull Request（PR）を作成してください。
- コードや設定の変更を伴うタスクでは、ユーザーから明示的に「PR不要」「ローカル確認のみ」等の指示がない限り、変更・検証の完了後にユーザーの確認を待たず、トピックブランチの作成・コミット・リモートへのプッシュ・Pull Request (PR) の作成までを一貫して自動で実行してください。

---

## 2. 言語ポリシー (Language Policy) - 【最重要】
本リポジトリにおけるエージェントの出力は、**すべて自然な日本語に統一**してください。

- **PRタイトル**: 日本語で記載（例: `feat: ユーザー認証フローのエラーハンドリング改善`）
- **PR本文**: すべて日本語で記載（概要・変更詳細・テスト結果など）
- **コミットメッセージ**: 日本語またはConventional Commits形式（概要部を日本語）
- **チャット応答・説明文**: 思考過程のサマリー、計画、報告はすべて日本語
- **専門用語の扱い**:
  - クラス名・関数名・API名・ライブラリ名・エラーコード等の固有名詞はそのまま英語（原文）を使用
  - 説明文・接続詞・解説のみを自然な日本語にする（無理な直訳を避ける）

---

## 3. Pull Request (PR) 作成規約

### 3.1. タイトルフォーマット
以下のプレフィックスを使用し、コロンの後に日本語で簡潔に要約してください。
- `feat:` 新機能の追加
- `fix:` バグ修正
- `refactor:` リファクタリング（機能追加・バグ修正を含まないコード改善）
- `docs:` ドキュメントの更新
- `test:` テストの追加・修正
- `chore:` ビルド・依存関係・設定ファイルの更新

### 3.2. PR本文フォーマット
PR本文は以下の構造を必ず維持してください。

```markdown
## 概要
<!-- 今回の変更の目的と概要を簡潔に記載（1〜3行程度） -->

## 変更内容
<!-- 変更した主な箇所を箇条書きで具体的に記載 -->
- 
- 

## 検証内容・テスト結果
<!-- 実施した動作確認、単体テスト/統合テストのコマンドと実行結果を記載 -->
- 実行コマンド: `pnpm lint:all`
- 結果: PASS (X tests passed)

## レビュアーへの確認事項・補足
<!-- 注意点やデザイン上のトレードオフがあれば記載。なければ「特になし」 -->
- 特になし
```

---

## 4. コミット規約 (Commit Guidelines)
- コミットは可能な限り論理的な単位で分割してください。
- コミットメッセージ例:
  - `feat: 認証トークンの自動更新ロジックを実装`
  - `fix: 日付フォーマットのタイムゾーンずれを修正`
  - `test: ユーザー登録APIの境界値テストを追加`

---

## 5. コーディングおよび実装基準 (Coding Standards)
1. **既存パターンの踏襲**: プロジェクト内の既存コードの命名規則、設計パターン、ディレクトリ構造に合わせる。
2. **スコープの限定**: 指示されたタスク以外の無関係なコードのリファクタリングやフォーマット変更を行わない。
3. **安全性の確保**: 破壊的変更（Breaking Changes）を避け、後方互換性を維持する。
4. **テスト駆動・検証**:
   - 変更に関連するテストが存在する場合は必ず実行し、全件パスすることを確認する。
   - 新規機能やバグ修正を行う場合は、可能な限り再現テスト・ユニットテストを追加する。
   - PR 作成前に `pnpm lint:all`、`pnpm spell-check`（`**/*.md` も対象）、`pnpm test` がすべてパスすることを確認する（CI ではさらに `pnpm audit --audit-level=high` と `pnpm test:coverage` も実行される）。
5. **右クリック（`contextmenu`）の OS 差への考慮**:
   - Windows では右クリック解放時（`mouseup` 後）に `contextmenu` が発火するのに対し、Windows 以外の OS（macOS / Linux）では右クリック押下時（`mousedown` 側）に `contextmenu` が発火する。そのままでは右ドラッグによるマウスジェスチャ開始とコンテキストメニュー表示が衝突する。
   - 本拡張機能ではこの OS 差を回避するため、macOS / Linux 環境では初回 `contextmenu` を `event.preventDefault()` で抑止し、500ms 以内の右ダブルクリックでコンテキストメニューを開く仕様としている（Windows 環境ではジェスチャ成立時のみ `nextMenuSkip` により抑止）。
   - 関連実装: `src/js/app/content/content_handler.ts`（`createContextMenuHandler`、`shouldSuppressEarlyContextMenu`）、`src/js/app/platform.ts`（`isMacOrLinuxPlatform`）。
   - マウスイベント（`mousedown` / `mousemove` / `mouseup` / `contextmenu`）やジェスチャの開始・終了制御を改修する際は、Windows と Windows 以外の OS（macOS / Linux）双方のイベント発火順序を必ず考慮し、`src/js/app/content/handler.test.ts` および `src/js/app/platform.test.ts` で両 OS の挙動を検証すること。
6. **リンクの新規タブ遷移（`:visited` パーティショニングと OS 差）**:
   - リンク URL がある `new_tab` / `new_tab_background` は、Chrome の `:visited` トリプルキー・パーティショニングで既読状態を反映させるため、Background の `chrome.tabs.create()` ではなく Content Script 側（`src/js/app/content/content_scripts.ts` の `openLinkInNewTab`）で detached `<a>` の `click` イベントを発火して開く（リンク URL がない場合のみ Background にフォールバック）。
   - バックグラウンドタブで開く際の修飾キーは OS により異なり、macOS では `metaKey: true`、Windows / Linux では `ctrlKey: true` を使用する（`src/js/app/platform.ts` の `isMacPlatform`）。
7. **セキュリティ基準（`event.isTrusted`・URL 検証・XSS / Prototype Pollution・CSP）**:
   - Web ページからの合成イベントによる誤作動・乗っ取りを防ぐため、Content Script および Options Page の全 DOM イベントで `event.isTrusted` を検証する（`src/js/app/content/content_handler.ts`、`src/options_page/dom_utils.ts`、`src/options_page/gesture_canvas_input.ts`）。
   - 外部リンク URL は `normalizeSafeHttpUrl` / `isSafeUrl`（`http:` / `https:` のみ許可）、タブ生成 URL は `isSafeTabUrl`（`http:` / `https:` / `chrome:` / `chrome-extension:` のみ許可）で検証する（`src/js/app/url.ts`）。
   - DOM 描画に `innerHTML` を使用せず `textContent` 等を使い、オブジェクトのプロパティ存在確認には `Object.prototype.hasOwnProperty.call` を使用する（`.jules/sentinel.md` 参照）。
   - `src/manifest.json` の厳格な CSP（`extension_pages: "default-src 'self'; script-src 'self'; object-src 'self'; style-src 'self';"`）に従い、オプション画面ではインラインスクリプト・インラインスタイルを使用しない。
8. **Manifest V3 Service Worker の状態管理**:
   - MV3 の Service Worker はアイドル時に終了しモジュール変数が揮発するため、ページ遷移や再起動をまたぐ状態（`nextMenuSkip` 等）は `chrome.storage.session` に永続化する（`src/js/app/background/background.ts`）。
   - 非同期で `sendResponse` を返す `chrome.runtime.onMessage` ハンドラは必ず `return true` を返す。
9. **コンテンツスクリプト実行環境と特殊仕様**:
   - `src/manifest.json` により `all_frames: true`・`run_at: document_start` で注入されるため、iframe 内での動作および初期化時に `document.body` が未生成である可能性を考慮する。
   - 拡張機能更新後に既存タブで `Extension context invalidated.` が発生した場合は、リロード確認ダイアログを 1 回だけ表示しリロードまで一時無効化する（`createVersionUpNotifier`）。
   - `Ctrl` キー押下中はマウスジェスチャ無効。ジェスチャ中のタブ切替による `mouseup` 取りこぼし対策として、`window.focus` 時にキーボード・ジェスチャ状態をリセットする。
10. **ジェスチャ定義の単一情報源と型網羅性**:
    - 全ジェスチャの定義（表示順・ID・Option キー・既定コマンド・日英ラベル）は `src/js/app/gestures.ts` の `GESTURE_DEFINITIONS` を単一情報源とし、`ContentActionCode` / `BackgroundActionCode` の網羅性は型で強制されている。新規ジェスチャ追加時は `src/js/app/gestures.ts`、`src/js/app/domains/ValueObjects/option.ts`、および対応アクション（`content_scripts.ts` または `src/js/app/background/backgroundActions.ts` 配下）を合わせて更新する。
11. **OS 判定とパフォーマンス配慮**:
    - OS 判定は `src/js/app/platform.ts` を使用し、Client Hints（`navigator.userAgentData.platform`）を優先、未対応環境のみ `userAgent` にフォールバックする。高頻度イベント内での再解析を避けるため初期化時にキャッシュする（`.jules/bolt.md` 参照）。
12. **ビルド・Lint 制約**:
    - 本番ビルド（`--mode production`）では `scripts/build.mjs` の `drop: ['console']` により `console.*` が削除される。
    - `eslint.config.mjs` により `max-len: 100`、`max-lines-per-function: 60`、import / export / オブジェクト・interface・分割代入キーのアルファベット順ソート、`@typescript-eslint/no-floating-promises` がエラーとして強制される。

---

## 6. 禁止事項 (Prohibited Actions)
- 英語でのPR作成やチャット返答（コード内のコメント・コミット規約の型名を除く）
- テストが失敗した状態でのPR作成
- `package.json` / `requirements.txt` / `go.mod` 等への不要な依存関係の無断追加
- 秘密情報（APIキー、トークン、環境変数の実値など）のハードコードおよびコミット
