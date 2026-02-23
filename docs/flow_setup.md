# 1. セットアップフロー (Setup Flow)

システムを初回デプロイした際、スプレッドシート（DBの役割）を初期化するフローです。

```mermaid
sequenceDiagram
    actor Admin as 管理者
    participant GAS as GAS (Code.ts)
    participant Sheet as スプレッドシート

    Admin->>GAS: 初回実行 (setupSpreadsheet)
    activate GAS
    GAS->>Sheet: 「設定」シートの存在確認
    alt 存在しない場合
        GAS->>Sheet: 「設定」シートを作成
        GAS->>Sheet: ヘッダーと初期ダミーデータを設定
    end

    GAS->>Sheet: 「登録データ」シートの存在確認
    alt 存在しない場合
        GAS->>Sheet: 「登録データ」シートを作成
        GAS->>Sheet: ヘッダーを設定
    end
    
    GAS->>Sheet: 1行目を固定 (Frozen Rows)
    deactivate GAS
    Note over Admin,Sheet: セットアップ完了
```
