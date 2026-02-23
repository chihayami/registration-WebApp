# 練習参加登録システム (Participation Practice System)

Google Apps Script (GAS)をバックエンドとして利用した、練習参加の登録およびキャンセルができるWebアプリケーションです。
フロントエンドはHTML/CSS/JS、バックエンドはTypeScriptで書かれており、esbuildでバンドルしてclaspを使ってデプロイします。

## 機能
- **練習一覧表示**: 開催中の練習一覧と参加状況（残枠）を確認できます。
- **参加登録**: 複数日程の練習へ同時に参加登録が可能です（氏名・級・鍵当番希望なども送信）。
- **キャンセル**: 自分の登録情報を検索してキャンセルできます。
## ドキュメント
システムの処理フロー図は `docs/` ディレクトリにまとめてあります。
- [1. セットアップフロー (Setup Flow)](./docs/flow_setup.md)
- [2. 練習枠・会場登録フロー (Practice Registration Flow)](./docs/flow_register_practice.md)
- [3. 参加登録フロー (Participation Flow)](./docs/flow_participate.md)
- [4. キャンセルフロー (Cancellation Flow)](./docs/flow_cancel.md)
- [5. 記録・参加者閲覧フロー (View Records Flow)](./docs/flow_view_records.md)

## 技術スタック
- **フロントエンド**: HTML, ローカルVanilla JS, [Materialize CSS](https://materializecss.com/) (CDN)
- **バックエンド**: TypeScript, Google Apps Script (GAS)
- **ビルド・デプロイ**: Node.js, esbuild, clasp
- **テスト**: Jest, ts-jest

## 開発環境のセットアップ

### 1. リポジトリのクローンとパッケージインストール
```bash
git clone <repository_url>
cd participation-practice
npm install
```

### 2. Google Apps Script の設定 (clasp)
あらかじめ [Google Apps Script API](https://script.google.com/home/usersettings) を有効にしておき、claspにログインします。
```bash
npx clasp login
```

ルートディレクトリにある `.clasp.json` をご自身のGASプロジェクトIDに合わせて設定してください。
または、新しくプロジェクトを作成します。
```bash
npm run create
```

### 3. デプロイの実行
ソースコード（TypeScriptやHTMLファイル）をビルドして、GAS環境へデプロイします。
```bash
npm run deploy
```
※ `deploy` コマンドは、`npm run test` -> `node build.js` -> `clasp push` -> `clasp deploy` を一括して実行します。

### 4. スプレッドシートの初期設定（Webアプリの初回起動時）
デプロイしたWebアプリ（`Code.ts`の`setupSpreadsheet`）を実行して、スプレッドシート側に「設定」シートと「登録データ」シートを生成してください。

## スクリプト一覧 (package.json)
- `npm run start` : ローカルのExpressサーバーを立ち上げてUIの動作確認をします。（GAS特有のAPIはモック化されます）
- `npm test` : Jestによるユニットテストを実行します。
- `npm run build` : `.ts`ファイルを1つの`Code.js`にバンドルし、必要なHTMLを`dist`ディレクトリにまとめます。
- `npm run push` : clasp を使ってビルド結果（`dist`）をGASへプッシュします。
- `npm run deploy` : バージョンを作成しWebアプリとしてデプロイします。
