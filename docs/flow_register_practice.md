# 2. 練習枠・会場登録フロー (Practice Registration Flow)

管理者が新しい練習枠や会場の情報を追加するフローです。（※UIの「登録データ確認用パネル」からの実行を想定）

```mermaid
sequenceDiagram
    actor Admin as 管理者
    participant UI as クライアント (HTML/JS)
    participant GAS as GAS API (addPractice)
    participant Sheet as スプレッドシート(設定シート)

    Admin->>UI: 日付・時間・場所・対象・定員を入力し追加ボタン下下
    UI->>GAS: google.script.run.addPractice(payload)
    activate GAS
    
    GAS->>GAS: LockServiceで排他制御(排他ロック取得)
    alt ロック失敗 (タイムアウト)
        GAS-->>UI: エラー例外 (サーバー混雑)
    else ロック成功
        GAS->>Sheet: 現在の最大ID(P-xxx)を取得
        GAS->>GAS: 次のIDを採番 (P-xxx + 1)
        GAS->>Sheet: 新しい行（練習枠データ）を追記
        GAS->>GAS: 排他ロック解除
        GAS-->>UI: 成功レスポンス・新ID
    end
    deactivate GAS
    
    UI->>Admin: 完了メッセージとリストの再読み込み
```
