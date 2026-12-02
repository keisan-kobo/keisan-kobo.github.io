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

## 検証
`docs/verify/<slug>.md`（判定・式・根拠・テスト表）と `tests/<slug>.test.mjs`（`node:test` で calc.js を検算）。
