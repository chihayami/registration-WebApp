# 5. 記録・参加者閲覧フロー (View Records Flow)

管理者がWebアプリケーション（`results.html`など）を通じて、各練習の参加者一覧を閲覧するフローです。

```mermaid
sequenceDiagram
    actor Admin as 管理者
    participant UI as クライアント (HTML/JS)
    participant GAS as GAS API (getPracticeResults)
    participant Sheet as スプレッドシート

    Admin->>UI: 参加者一覧ページを開く
    UI->>GAS: google.script.run.getPracticeResults()
    activate GAS
    
    GAS->>GAS: 最新の練習枠情報を取得 (getActivePractices)
    
    GAS->>Sheet: 登録データ全件読み込み
    GAS->>GAS: キャンセルされていない登録データを各練習枠(ID)ごとに紐付け・集計
    GAS-->>UI: 練習枠情報・参加者リストの構造化データ
    deactivate GAS
    
    UI->>Admin: 練習日ごとの参加者一覧（氏名、級、鍵当番、みまもり）を展開して表示
```
