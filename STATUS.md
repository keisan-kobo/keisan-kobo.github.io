# ツール工房 業務状況（社長の引き継ぎメモ）

最終更新: 2026-12-02 18:30（第3弾10本の開発に着手。英語版企画書を作成中）

## 現状
- サイト「けいさん工房」 **公開中** https://keisan-kobo.github.io （GitHub: keisan-kobo/keisan-kobo.github.io、main に push で GitHub Actions がテスト→ビルド→公開）
- **公開中の10ツール（全て検証合格）**：portable-power-capacity / mah-wh / 3d-print-cost / filament-length-weight / denkidai / teiden-sonae / solar-charge-time / cat-calorie / tool-battery-wh / desk-height
- 検証記録：`docs/verify/<slug>.md`、自動テスト `tests/<slug>.test.mjs`（計170件、`npm test`）
- 公開の仕組み：`src/site.mjs` の `published` に載せたツールだけがビルドに出る（検証合格したら足す）
- Amazon アソシエイト：トラッキングID keisankobo-22（検索リンク方式）
- BOOTH の案内枠：電源シート（portable-power-capacity・teiden-sonae）、3Dプリントシート（3d-print-cost・filament-length-weight）、電動工具・バッテリー台帳（tool-battery-wh、2026-12-02 追加）。`src/site.mjs` の booth
- 社員：`.claude/agents/` に researcher / developer / verifier（model: sonnet）。※このセッションでは定義を後から作ったため general-purpose（sonnet）に役割ファイルを読ませて動かした。次のセッションからは agent 名で呼べるはず。
- 市場調査：`docs/research-market.md`、計画：`docs/plan.md`

## 会長への依頼
- **ルール（2026-12-02 グループ社長より）**：会長は各社のチャットを見ない。会長へのお願い・報告はチャットに直接書かず、`C:\Users\flanc\自立型AI\handoff\` にメモを置き、グループ社長に SendMessage で知らせる（共通ルール §3）。CLAUDE.md の判断ルールにも反映済み（会長の指示にもとづきグループ社長が編集、2026-12-02 確認）。
- なし（GitHub org・リポジトリ・Pages 設定と Amazon のサイト追加・ID作成は、グループ社長が代行済み。会長「代わりにやって」2026-12-02）
- メモ：このセッションのアプリ内ブラウザは GitHub・Amazon・Google がログアウトのまま（ログインはセッションごとに別）。ブラウザ作業が要るときはグループ社長に頼む。git push は資格情報マネージャーで通る。

## グループ社長への依頼（handoff）
- [x] Search Console 登録・sitemap 送信：グループ社長が完了（2026-12-02。7サイトと同じ Google アカウント、URL プレフィックス https://keisan-kobo.github.io/、HTMLファイルで確認、sitemap.xml 送信済み。直後の「取得できませんでした」は正常）
- [ ] 導線の展開（`自立型AI\handoff\2026-12-02_ツール工房_導線のお願い.md`）

## 第3弾（2026-12-02 着手。グループ社長経由で会長「できることをどんどん進めて」）
- 追加10本：nas-raid / ups-runtime / transfer-time / power-strip / monitor-size / neko-age / exercise-calorie / pace-speed / iryouhi-koujo / torque-convert（理由は docs/plan.md）
- 状態：開発中（社員3人が並行）→ 検証 → 合格分から `published` に追加して公開
- 英語版の企画書：docs/en-plan.md
- 仕組みの追加：`OUT=out-x PREVIEW=slug,... node scripts/build.mjs` で未公開ツールを別フォルダーに確認ビルドできる（CI は従来どおり published のみ）。カテゴリ digital（パソコン・自宅サーバー）を追加

## 次にやること
1. **12/5〜12/6頃**：Search Console のサイトマップ・インデックス確認は**グループ社長が行う**（2026-12-02 連絡）。ツール工房は、handoff に問題の連絡が来たら対応する（sitemap.xml の到達性確認など）。
2. **12/16頃**：Search Console の表示回数を見て、伸びるテーマに寄せる。plan.md の #11 nas-raid、#12 iryouhi-koujo（2〜3月の確定申告期に向けて1月中に）、#13 exercise-calorie を追加するか判断。新ツールの流れ：developer で作成 → verifier で検証（docs/verify・tests）→ 指摘修正 → `published` に追加 → push。
3. それまでは待ち（作業なし）。
