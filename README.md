# 地域の外来チェック
Cloudflare Pages の Git 連携用の独立した静的サイト。公開ブランチは main、ビルドコマンドは空欄、出力先は public。公開対象は public 内のみ。
製品データのある開発PCで node export.mjs <保存フォルダー> を実行すると公開用の地域集計を再作成できます。Node.js の node:sqlite を使用。公開前に地域・年・施設数と人口分母を確認してください。公開用データ更新時は sw.js のキャッシュ名も更新します。
地域と診療科のリンク例は /?region=43203&topic=内科系。ホーム画面への追加はiPhoneでは共有メニュー、Androidではブラウザメニューから操作します。

## 訪問と地域切り替えの集計

CloudflareでD1を作成し、コンソールで `visits-schema.sql` を実行します。Pagesプロジェクトの本番環境で、そのD1を `VISITS` という名前で割り当て、`functions` があるこのフォルダーを起点に再公開します。プレビューを計測する場合は別のD1を割り当てます。

同じタブ内の再読み込みは1訪問として扱います。別の地域を表示した訪問を、操作回数にかかわらず1件と数えます。地域名や個人情報は送信せず、訪問ごとのランダムな番号と地域変更の有無のみを送ります。通信できない場合は記録されないことがあります。

D1のコンソールで次のSQLを実行すると、訪問数、地域を変更した訪問数、割合を確認できます。期間を絞る場合は `opened_at`（UTC）を使います。

共有ボタンとリンクコピーから発行した結果URLの `ref=share` で共有流入を識別します。訪問中にそのリンクを開いた場合も共有流入として数え、SNSごとの区別は行いません。D1管理画面の「データを探索」で `trial_shared_visit_metrics` を開くと、確認用の訪問を除いた共有流入の訪問数と地域切り替え率を確認できます。

共有計測追加前の保存先を更新する場合は、`PRAGMA table_info(trial_visits);` で列を確認します。`shared` が無い場合のみ、公開前に `ALTER TABLE trial_visits ADD COLUMN shared INTEGER NOT NULL DEFAULT 0 CHECK (shared IN (0, 1));` を実行してから `visits-schema.sql` を実行します。

```sql
SELECT COUNT(*) AS visits,
       COALESCE(SUM(switched), 0) AS switched_visits,
       ROUND(100.0 * SUM(switched) / NULLIF(COUNT(*), 0), 1) AS switched_percent
FROM trial_visits;
```
