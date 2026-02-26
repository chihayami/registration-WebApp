# 練習参加登録システム (Participation Practice System)

本ディレクトリは、競技かるた会の練習参加予約・定員管理システムを含みます。

> [!IMPORTANT]  
> **Supabase への移行について (Migration to Supabase)**  
> 当システムは現在、静的ホスティングとGoogle Apps Script (GAS) をJSON APIとして利用する構成で稼働していますが、今後はプロジェクト全体の認証基盤（`auth-app`）と連携するため、**Supabaseをバックエンドとするアーキテクチャへの全面移行**が計画されています。
> 移行後のデータベース設計や新機能についての詳細は、[練習参加登録システム 仕様書 (`docs/practice_spec.md`)](./docs/practice_spec.md) をご参照ください。以下の手順は、現在の（移行前の）GASベース環境に向けたものとなります。

---

本システムは、静的ホスティング（GitHub Pages / GitLab Pages等）で動作するフロントエンドと、Google Apps Script (GAS)をJSON APIとして利用するバックエンドを組み合わせた完全分離型のモダンな構成を利用しています。
これにより、GAS特有の画面読み込み遅延がなくなり、高速な表示を実現しています。

## 機能
- **練習一覧表示**: 開催中の練習一覧と参加状況（残枠）を確認できます。
- **参加登録**: 複数日程の練習へ同時に参加登録が可能です（氏名・級・鍵当番希望なども送信）。
- **キャンセル**: 自分の登録情報を検索してキャンセルできます。
- **会場・練習日程の管理**: 練習枠の追加、会場マスターの編集が行えます。

## 技術スタック (Current)
- **フロントエンド**: HTML, ローカルVanilla JS (Vercel, GitHub Pages 等でホスト可能)
- **バックエンド**: TypeScript, Google Apps Script (GAS) を JSON API として利用
- **通信層**: Fetch API (`src/api_client.js`)
- **ビルド・デプロイ**: Node.js, esbuild, clasp
- **テスト**: Jest, ts-jest

## 開発環境とデプロイの手順

### 1. リポジトリのクローンとパッケージインストール
```bash
git clone <repository_url>
cd participation-practice
npm install
```

### 2. GAS バックエンドの設定とデプロイ
あらかじめ [Google Apps Script API](https://script.google.com/home/usersettings) を有効にしておき、claspにログインします。
```bash
npx clasp login
```

ルートディレクトリにある `.clasp.json` をご自身のGASプロジェクトIDに合わせて設定し、デプロイコマンドを実行します。
```bash
# GASへバックエンドコード (dist/gas) をビルド＆デプロイ
npm run deploy
```
デプロイ完了後、GAS上で「Webアプリとして導入（全員がアクセス可能）」を行ってください。
※初回は `setupSpreadsheet()` 関数を実行してシート構造を作成します。

### 3. フロントエンドの設定 (APIエンドポイントの接続)
GASから発行された Web App の URL をコピーし、`src/config.js` に貼り付けます。
```javascript
export const config = {
  GAS_API_URL: 'https://script.google.com/macros/s/XXXXX/exec'
};
```

### 4. フロントエンドのビルドとホスティング
```bash
npm run build
```
実行すると `dist/public/` フォルダ内にフロントエンド用の静的ファイルが出力されます。
この `dist/public/` ディレクトリの中身を GitHub Pages, GitLab Pages, Vercel 等にデプロイして公開してください。

## スクリプト一覧 (package.json)
- `npm run start` : `dist/public/` フォルダをローカルサーバー (`http-server`) で起動し、動作確認を行います。
  - **ローカルテスト(モックモード)について**: `src/config.js` の `GAS_API_URL` が未設定(`YOUR_GAS_WEB_APP_URL_HERE`のまま)の場合は、自動的にモックデータを使用して画面遷移やフォーム動作のテストが可能です。実際にGASのデータを使用したい場合は、一時的に`config.js`に本物のURLを設定して起動してください。
- `npm test` : Jestによるユニットテストを実行します。
- `npm run build` : `.ts`ファイルをGAS用の`dist/gas/Code.js`にバンドルし、フロントエンド用ファイルを`dist/public/`へ出力します。
- `npm run deploy` : GASへ設定ファイルとバックエンドコードをプッシュし、デプロイします。
