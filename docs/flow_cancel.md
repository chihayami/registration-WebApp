# 4. キャンセルフロー (Cancellation Flow)

ユーザーがWebアプリケーション（`cancel.html`など）を通じて、自身の参加登録をキャンセルするフローです。

```mermaid
sequenceDiagram
    actor User as ユーザー
    participant UI as クライアント (HTML/JS)
    participant GAS as GAS API
    participant Sheet as スプレッドシート(登録データ)

    %% 検索フェーズ
    User->>UI: 名前とフリガナを入力し「検索」ボタン押下
    UI->>GAS: google.script.run.getUserRegistrations(name, ruby)
    activate GAS
    GAS->>Sheet: 登録データ全件読み込み
    GAS->>GAS: 名前とフリガナが一致し、未キャンセルのデータを抽出
    GAS-->>UI: 該当する登録データのリスト (rowIndex, practice情報包含)
    deactivate GAS
    UI->>User: 予約済み一覧を表示

    %% キャンセル実行フェーズ
    User->>UI: 特定の予約の「キャンセル」ボタン押下
    UI->>UI: 本当にキャンセルするか確認ダイアログ
    UI->>GAS: google.script.run.cancelRegistration(rowIndex)
    activate GAS
    
    GAS->>GAS: LockServiceで排他制御(排他ロック取得)
    alt ロック失敗 (タイムアウト)
        GAS-->>UI: エラー例外 (サーバー混雑)
    else ロック成功
        GAS->>Sheet: 指定された行(rowIndex)の「キャンセル」列に "キャンセル" と書き込み
        GAS->>GAS: 排他ロック解除
        GAS-->>UI: キャンセル成功レスポンス
    end
    deactivate GAS
    
    UI->>User: 「キャンセルしました」メッセージとリストの再描画
```
