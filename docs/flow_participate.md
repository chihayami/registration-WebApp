# 3. 参加登録フロー (Participation Flow)

ユーザーがWebアプリケーション（`register.html`など）を通じて、開催中の練習枠に自身の参加登録を行うフローです。

```mermaid
sequenceDiagram
    actor User as ユーザー
    participant UI as クライアント (HTML/JS)
    participant GAS as GAS API (submitRegistration)
    participant Sheet as スプレッドシート(登録データ)

    User->>UI: 名前、フリガナ、段位、希望日(複数可)を入力
    User->>UI: 「登録する」ボタン押下
    UI->>UI: バリデーションチェック (氏名未入力など)
    
    UI->>GAS: google.script.run.submitRegistration(payload)
    activate GAS
    
    GAS->>GAS: LockServiceで排他制御(排他ロック取得)
    alt ロック失敗 (タイムアウト)
        GAS-->>UI: エラー例外 (サーバー混雑)
    else ロック成功
        GAS->>GAS: 最新の練習枠・残枠状況を取得 (getActivePractices)
        loop 選択された各練習枠
            GAS->>GAS: 枠が存在するかチェック
            GAS->>GAS: 定員オーバーしていないかチェック
        end
        
        alt 定員オーバーなどのエラーあり
            GAS->>GAS: 排他ロック解除
            GAS-->>UI: エラー例外 (既に定員到達など)
        else 正常
            loop 選択された各練習枠
                GAS->>Sheet: スプレッドシートへ新しい行（参加者データ）を追記
            end
            GAS->>GAS: 排他ロック解除
            GAS-->>UI: 登録成功レスポンス
        end
    end
    deactivate GAS
    
    alt 成功
        UI->>User: 完了画面へリダイレクト または 成功メッセージ表示
    else エラー
        UI->>User: エラーメッセージを表示
    end
```
