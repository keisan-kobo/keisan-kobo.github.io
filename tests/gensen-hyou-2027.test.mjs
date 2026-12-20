import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { monthlyTax, compare } from "../src/tools/gensen-hyou-2027/calc.js";
import { TABLES } from "../src/tools/gensen-hyou-2027/tables.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/gensen-hyou-2027/" + f, import.meta.url), "utf8");
const fx = JSON.parse(fs.readFileSync(new URL("./fixtures/gensen-getsugaku.json", import.meta.url), "utf8"));
const f = (n) => n.toLocaleString("ja-JP");

test("国税庁の表の値（2年分、離れた46行以上×扶養0〜7人）と一致する。行の下端と上端の両方", () => {
  let n = 0;
  for (const y of [2026, 2027]) {
    assert.ok(fx[y].length >= 23);
    for (const [lo, hi, ...tax] of fx[y])
      tax.forEach((v, d) => {
        assert.equal(monthlyTax(y, lo, d), v, `${y} ${lo} ${d}人`);
        assert.equal(monthlyTax(y, hi - 1, d), v, `${y} ${hi - 1} ${d}人`);
        n++;
      });
  }
  assert.ok(n >= 368);
});

test("グループ社長の確認値：299,000円以上302,000円未満・0人で 7,930円→7,760円", () => {
  for (const pay of [299000, 300000, 301999]) {
    const r = compare({ pay, dependents: 0 });
    assert.deepEqual([r.before, r.after, r.diff, r.year], [7930, 7760, -170, -2040]);
  }
});

test("国税庁「税額表の使い方」の計算例：420,000円−63,400円＝356,600円・扶養2人 → 6,860円", () => {
  assert.equal(monthlyTax(2027, 420000 - 63400, 2), 6860);
});

test("表の形：行数、並び、いちばん下の行より少なければ0円", () => {
  assert.equal(TABLES[2026].rows.length, 231);
  assert.equal(TABLES[2027].rows.length, 228);
  for (const y of [2026, 2027]) {
    const R = TABLES[y].rows;
    for (let i = 1; i < R.length; i++) {
      assert.ok(R[i][0] - R[i - 1][0] >= 1000 && R[i][0] - R[i - 1][0] <= 3000);
      for (let c = 1; c <= 8; c++) assert.ok(R[i][c] >= R[i - 1][c]); // 給料が増えて税額が減ることはない
    }
    for (const r of R) for (let c = 2; c <= 8; c++) assert.ok(r[c] <= r[c - 1]);
    assert.ok(R.at(-1)[0] < 740000 && TABLES[y].high[0][0] === 740000);
  }
  assert.deepEqual([monthlyTax(2026, 104999), monthlyTax(2026, 105000)], [0, 170]);
  assert.deepEqual([monthlyTax(2027, 110999), monthlyTax(2027, 111000)], [0, 140]);
});

test("高い給料の式：基準の額は表の値どおり、途中は率をかけて1円未満切り捨て", () => {
  // 表の基準の額（PDF の6〜8ページ）
  assert.deepEqual([740000, 790000, 960000, 1710000, 2130000, 2170000, 2210000, 2250000, 3500000].map((p) => monthlyTax(2026, p)), [71680, 81890, 121820, 374520, 549440, 571220, 593000, 614770, 1125270]);
  assert.deepEqual([740000, 790000, 960000, 1720000, 2130000, 2170000, 2210000, 2250000, 3500000].map((p) => monthlyTax(2027, p, 7)), [25740, 35950, 75870, 331940, 504150, 525930, 547710, 569480, 1079980]);
  // 手計算：800,000円＝81,210＋10,000×23.483%＝2,348.3 → 83,558
  assert.equal(monthlyTax(2027, 800000), 83558);
  assert.equal(monthlyTax(2026, 800000), 84238);
  // 1,000,000円＝121,130＋40,000×33.693%＝13,477.2 → 134,607
  assert.equal(monthlyTax(2027, 1000000), 134607);
  // 4,000,000円＝1,125,240＋500,000×45.945%＝229,725
  assert.equal(monthlyTax(2027, 4000000), 1354965);
  // 740,000円から790,000円までの式は、次の基準の額につながる（20.42%）
  for (const y of [2026, 2027]) assert.equal(monthlyTax(y, 740000) + 50000 * 0.2042, monthlyTax(y, 790000));
});

test("扶養が7人を超えると、1人ごとに1,610円を引く。0円より下にはならない", () => {
  assert.equal(monthlyTax(2027, 700000, 9), monthlyTax(2027, 700000, 7) - 3220);
  assert.equal(monthlyTax(2027, 200000, 10), 0);
});

test("入力チェック", () => {
  for (const bad of [{ pay: "" }, { pay: -1 }, { pay: "a" }, { pay: 10000001 }, { pay: 300000, dependents: -1 }, { pay: 300000, dependents: 1.5 }, { pay: 300000, dependents: 21 }])
    assert.equal(compare(bad).valid, false, JSON.stringify(bad));
  assert.equal(compare({ pay: 300000, dependents: "" }).dependents, 0);
});

test("早見表・冒頭・説明文が計算と一致し、必ず書く注意がある", () => {
  const html = read("body.html");
  const rows = [...html.matchAll(/<tr data-pay="(\d+)" data-dep="(\d)"><td>([\d.]+)万円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><td class="num">(−?[\d,]+)円<\/td><\/tr>/g)];
  assert.equal(rows.length, 18);
  for (const [, pay, dep, man, b, a, d] of rows) {
    const r = compare({ pay: Number(pay), dependents: Number(dep) });
    assert.equal(Number(man) * 10000, Number(pay));
    assert.deepEqual([b, a, d], [f(r.before), f(r.after), r.diff === 0 ? "0" : "−" + f(-r.diff)]);
  }
  const m = JSON.parse(read("meta.json"));
  assert.ok(m.lead.includes("7,930円から7,760円になり、月170円少なくなります") && m.lead.includes("手取りの増減になるとは限りません"));
  assert.ok(m.description.includes("7,930円→7,760円で月170円"));
  for (const w of ["年末調整", "社会保険料と住民税は計算に入っていません", "賞与", "乙欄", "日額表"]) assert.ok(html.includes(w), w);
  assert.ok(read("ui.js").includes("1年の手取りがこの額だけ変わるとは限りません"));
});
