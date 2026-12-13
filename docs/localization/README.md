# 表示言語の保守

日本語が原文かつ既定の表示言語です。翻訳がない文言は常に日本語で表示されます。翻訳は表示時にだけ行い、ゲーム通信、受信データ、ID、記録、計算、任務判定は変更しません。ゲーム画面(webview)は翻訳しません。

## 構成

| ファイル | 内容 |
| --- | --- |
| `src/common/i18n/index.ts` | 言語設定の正規化、ゲーム用語・艦名の翻訳 |
| `src/renderer/src/i18n.ts` | 画面用の `t()`、ゲーム名用の `gameText()` / `shipText()` |
| `src/renderer/src/locale.ts` | ゲーム内のIDと共通用語キーの対応表 |
| `src/common/i18n/locales/{ja,ko}/messages.json` | 画面・機能ごとの文言 |
| `src/common/i18n/locales/{ja,ko}/terms.json` | 画面で共有する用語 |
| `src/main/i18n.ts` | Mainプロセス用の `kcBrowser.*` の翻訳 |
| `src/common/i18n/terminology.json` | 用語の原本(`kind`、`status`、`basis`、`note`) |
| `src/common/i18n/terms.json` | `terminology.json` から生成するゲーム用語 |
| `src/common/i18n/locales/ko/ship-names.json` | 艦船マスターIDごとの韓国語艦名。敵艦・改造段階を含む |
| `KOREAN_GLOSSARY.md`、`KOREAN_REVIEW.md` | 確定用語一覧と未確定一覧(生成) |
| `src/renderer/src/assets/lang-ko.scss` | 韓国語表示のときだけ適用するスタイル(単語単位の改行、タイトルバーの艦船・装備数の表示など) |
| `src/renderer/src/fit-text.ts` | 韓国語の艦名などが欄に収まらないとき、文字を少し小さく・横に少し縮めて表示する |

設定の `language` は既存の設定ファイルに保存されます。古い設定や不明な値は日本語になります。表示言語の変更は各Rendererに通知されます。

## 文言の追加

- 画面文言は `t('optionTitleBar.close')` のようにキーで参照します。値を含む場合は `t('update.downloadProgress', [37])` のように渡し、辞書では `{0}` で受け取ります。共通用語は `t('terms.appName')` または辞書内の `@:{'terms.appName'}` で参照します。
- ゲームから受け取る名称は `gameText(name)`、艦名は `shipText(mst)` で表示します。艦名は所持艦の個体IDと区別し、`mst.api_id` で検索します。日本語表示時と訳が未登録の場合は `mst.api_name` を使います。
- 韓国語訳がまだなくても動作は変わりません(日本語表示)。
- スタイルシートの `content` で表示する文言は `i18n.ts` の `styleTexts()` で CSS 変数として渡し、`content: var(--text-..., '日本語')` で参照します。

## 韓国語の更新

1. `npm run i18n:extract` で日本語文言の一覧(`ja-inventory.json`)を更新します。
2. 画面文言と共通用語は `locales/ja` と `locales/ko` の対応するファイルに同じキーで追加します。
3. 用語は `terminology.json` に `korean`、`status: "confirmed"`、`basis` を入力します。`basis` はナムウィキの表記なら `namuwiki`、略語・文章・ナムウィキにない名前の訳なら `translation`、韓国語担当者の判断なら `user` です。ナムウィキにない名前には `note` を付け、`KOREAN_REVIEW.md` で確認できるようにします。ラテン文字の名前は翻訳しません。
4. `npm run i18n:report` で実行用データと一覧を生成し、`npm run i18n:check` で検査します。

## 艦名の更新

韓国語の艦名は `locales/ko/ship-names.json` でIDごとに編集できます。日本語の艦名辞書は不要です。
新しい艦船マスターを取得したら、`api_mst_ship` を含むローカルのJSONを指定します。

```bash
node scripts/i18n-ship-names.cjs path/to/master.json
```

確認済みの用語と接尾辞から未登録のIDのみを追加します。既存の訳や過去のIDは保持します。
変換できない艦名は一覧に出力されます。元のマスターファイルはコミットしないでください。

## 検証

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run i18n:check
npm run i18n:templates
```

`i18n:templates` は変更した Vue テンプレートとインラインスタイルを、翻訳前の日本語に戻した状態で元のリビジョン(`fe80aa3`)と比較します。設定画面の言語選択は比較から除外します。既存の画面変更も差分として報告されます。別の基準を使う場合は `npm run i18n:templates -- <revision>` と指定します。

`scripts/localization-qa/main.cjs` は設定画面を元のビルドと比較します。元のリビジョンを別の場所でビルドし、`KOUBROWSER_BASELINE` にそのパスを指定して Electron で実行します。既存コントロールの位置・大きさ・フォント、韓国語の横はみ出しと切れを検査し、`KOUBROWSER_QA_OUTPUT` にスクリーンショットを保存します。
