# ツール工房 業務状況（社長の引き継ぎメモ）

最終更新: 2026-12-02 15:00（公開済み：7ツール。残り3本 tool-battery-wh・cat-calorie・desk-height 開発中。Search Console はグループ社長が登録）

## 現状
- サイト名「けいさん工房」、公開予定 https://keisan-kobo.github.io （GitHub org: keisan-kobo）
- 社員：`.claude/agents/` に researcher / developer / verifier（model: sonnet）。※定義はセッション開始後に作ったので、このセッションでは general-purpose（sonnet）に役割ファイルを読ませて動かしている。
- 市場調査：`docs/research-market.md`、計画：`docs/plan.md`（13ツール、優先順）
- 土台：`scripts/build.mjs`（依存なし、品質チェックつき）、固定ページ（運営者・プライバシー・お問い合わせ・404）、sitemap/robots、deploy.yml
- **公開中** https://keisan-kobo.github.io （2026-12-02）：portable-power-capacity / mah-wh / 3d-print-cost / filament-length-weight / denkidai / teiden-sonae / solar-charge-time（全て検証合格）。開発中：tool-battery-wh / cat-calorie / desk-height
- 公開の仕組み：src/site.mjs の `published` に載せたツールだけがビルドに出る（検証合格したら足す）。main に push で GitHub Actions がテスト→ビルド→公開

## 会長への依頼（2026-12-02 送付：自立型AI\handoff\2026-12-02_ツール工房_会長への依頼（ログイン）.md）
このセッションのアプリ内ブラウザで GitHub・Amazonアソシエイト・Google（Search Console）がログアウト状態。会長にログインだけしてもらい、org 作成・トラッキングID・Search Console は社長が行う。
- [x] GitHub：グループ社長が org keisan-kobo・リポジトリ・Pages 設定を代行（会長「代わりにやって」）→ 社長が push・公開
- [x] Amazon：グループ社長がサイト追加・トラッキングID keisankobo-22 作成 → 反映済み
- [ ] Search Console：グループ社長のブラウザで登録・sitemap 送信（依頼済み 2026-12-02）
- ※このセッションのアプリ内ブラウザは3サービスともログアウトのまま（ログインはセッションごとに別）
- ローカルは git init・初回コミット済み（main、author は 7サイト社と同じ Claude <noreply@anthropic.com>）

## 次にやること
1. 3本の検証（docs/verify/, tests/）→ 指摘修正
2. GitHub org keisan-kobo 作成 → keisan-kobo.github.io リポジトリ → Pages=GitHub Actions → push
3. Amazon アソシエイトでトラッキングID作成・サイト一覧に追加 → src/site.mjs の amazonTag
4. Search Console 登録（HTMLファイル確認、googlefed2adf3564b3f1f.html は public/ に配置済み）・sitemap 送信
5. docs/plan.md の #4〜#10 を開発 → 検証 → 公開（10本）
6. handoff に導線依頼（7サイト・BOOTH・はてなブログ）と完了報告
