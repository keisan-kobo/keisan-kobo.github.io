# けいさん工房（ツール工房のサイト）

公開URL: https://keisan-kobo.github.io （GitHub: keisan-kobo/keisan-kobo.github.io、main に push で GitHub Actions が公開）

依存パッケージなし。Node 22 以上。

```
npm run build   # dist/ に出力（品質チェックつき）
npm run serve   # http://localhost:4321
npm test        # tests/*.test.mjs（検証担当が書く計算テスト）
```

## ツールを1本足す
`src/tools/<slug>/` に4ファイル。見本は `src/tools/portable-power-capacity/`。

| ファイル | 中身 |
|---|---|
| `meta.json` | title（検索結果のタイトル）, h1, short（カード・パンくず用）, cardText, description, lead, category（`src/site.mjs` の categories）, order, updated, checked, booth（power/print3d/kanpu, 任意）, boothText, group（`src/site.mjs` の groupSites のキー）, amazon（[{label,q}] 検索リンク）, related（slug）, faq（[{q,a}]）, sources（[{name,url,note}]） |
| `body.html` | 入力フォーム（`<form id="calc-form" class="calc">`）→ 結果（`.result`）→「結果の見方」→「計算の考え方」（`.formula`）→「注意点」（`.box-warn`）。h1・FAQ・根拠・BOOTH・Amazon・関連は meta.json から自動で付く |
| `calc.js` | 計算だけの純粋関数を `export`。DOM に触らない（Node のテストから import する） |
| `ui.js` | `/assets/common.js`（num, fmt, yen, live, setText, setHTML, escapeHTML）と `./calc.js` を import して画面とつなぐ |

ビルドの品質チェック：必須ファイル・必須項目、「計算の考え方」「注意」の節、根拠URL、内部リンク切れ。

CSS の部品（`public/styles.css`）：`.calc` `.field` `.row2` `.unit` `.hint` `.choices` `.result .big` `.result dl` `.table-wrap` `.formula` `.box-warn` `.cards`。

## 点検の一覧
新しいページを作るとき・直すときは `docs/new-page-checklist.md` を1つずつ確かめる。

## 検証
`docs/verify/<slug>.md`（判定・式・根拠・テスト表）と `tests/<slug>.test.mjs`（`node:test` で calc.js を検算）。

## 英語版ツールを1本足す（/en/）
英語版は同じリポジトリの `/en/`。日本語ツールの `calc.js` を再利用する。
1. `src/en/tools/<slug>/` に `meta.json` / `body.html` / `ui.js`（＋米国向けの薄い `calc.js`）。見本は `src/en/tools/power-station-runtime/`。
   - `meta.json` は日本語版と同じ項目＋ `"ja": "<日本語版の slug>"`（必須。hreflang の相手になる。日本語版が公開済みであること）。
   - `calc.js` は `import ... from "../../../tools/<ja-slug>/calc.js"` で日本語版の計算を再利用し、米国向けの既定値・プリセット・単位だけ足す（純粋関数。Node から import 可）。`ui.js` は `/assets/common.js` と `./calc.js` を import。
   - `body.html` の必須の節は **"How it works"**（式は `.formula`）と **"Notes"**（`.box-warn`）。`meta.sources` に URL。
2. 確認ビルド（未公開のまま）：`OUT=out-d PREVIEW=en/<slug> node scripts/build.mjs`（全部なら `PREVIEW=en/all`。日本語と併用は `PREVIEW=en/<slug>,<ja-slug>`）。
3. 検証（`docs/verify/en-<slug>.md`、`tests/en-<slug>.test.mjs`）に合格したら `src/site.mjs` の `publishedEn` に slug を足す。
- `publishedEn` が空で PREVIEW も無いときは `/en/` を一切出さない（日本語の出力は hreflang・言語リンクも付かず従来どおり）。英語ツールがあると、日本語のトップ・固定ページ・対応ツールに hreflang（ja / en / x-default=日本語）と言語切り替えリンクが付く。
- 英語の固定ページ：`src/en/pages/*.html`（about / privacy / contact）。`<!-- IF_AMAZON -->…<!-- /IF_AMAZON -->` の中は Amazon タグがあるときだけ出る。
- **Amazon.com の差し込み**：`src/site.mjs` の `siteEn.amazonTag` にトラッキングIDを入れるだけ。入ると、各 meta.json の `amazon`（[{label,q}]）が amazon.com の検索リンク（`rel="sponsored nofollow"`）で出て、フッターに "As an Amazon Associate we earn from qualifying purchases." と、広告表記・About/Privacy の該当節が出る。空の間は一切出ない。

## Gumroad の案内枠（英語ページ）
`src/site.mjs` の `gumroad`（キー: power / print3d / filament / electricity。`name`・`price`・`url`、あれば `free`）を、英語の `meta.json` の `"gumroad": "<key>"` で指定すると、日本語版の BOOTH 枠と同じ位置・見た目で出る（ラベル "Spreadsheet version (made by us)"。`free` があれば無料版が主ボタン、製品版を併記）。説明文は任意の `"gumroadText"`。未知のキーはビルドエラー。日本語ツールには付けられない（BOOTH 枠を使う）。BOOTH の `booth` には `dojin` / `commission` / `car` も追加済み。
