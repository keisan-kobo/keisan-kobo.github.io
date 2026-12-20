import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { compare, DEEMED } from "../src/tools/shouhizei-2wari/calc.js";

// 根拠：国税庁 No.6351/No.6371/No.6505、令和8年度税制改正特集（2割・3割特例）、地方税法72条の83（78分の22）、同20条の4の2第3項（百円未満切り捨て）
const m = (r, k) => r.methods.find((x) => x.key === k);

test("本文の例：税込550万・仕入税込110万・第5種・令和8年分", () => {
  const r = compare({ sales: 5500000, salesBasis: "incl", purchases: 1100000, purchasesBasis: "incl", type: 5, year: "r8" });
  assert.equal(r.salesExcl, 5000000);
  assert.equal(r.salesTax, 390000);
  assert.equal(r.purchTax, 78000);
  assert.deepEqual([m(r, "honsoku").national, m(r, "honsoku").local, m(r, "honsoku").total], [312000, 88000, 400000]);
  assert.deepEqual([m(r, "kani").national, m(r, "kani").local, m(r, "kani").total], [195000, 55000, 250000]);
  assert.deepEqual([m(r, "special").national, m(r, "special").local, m(r, "special").total], [78000, 22000, 100000]);
  assert.deepEqual(r.cheapest, ["special"]);
});

test("令和9年分は3割特例：売上税額390,000×30%=117,000、地方33,000", () => {
  const r = compare({ sales: 5500000, salesBasis: "incl", purchases: 0, type: 5, year: "r9" });
  assert.equal(m(r, "special").national, 117000);
  assert.equal(m(r, "special").local, 33000);
  assert.match(m(r, "special").name, /3割特例/);
});

test("課税標準額は千円未満切り捨て：税抜1,234,567円 → 1,234,000 → 売上税額96,252", () => {
  const r = compare({ sales: 1234567, salesBasis: "excl", type: 5 });
  assert.equal(r.standard, 1234000);
  assert.equal(r.salesTax, 96252);
});

test("税込1,111,111円 → ÷1.1=1,010,100.9 → 標準額1,010,000 → 売上税額78,780", () => {
  const r = compare({ sales: 1111111, salesBasis: "incl", type: 5 });
  assert.equal(r.standard, 1010000);
  assert.equal(r.salesTax, 78780);
});

test("簡易課税 第1〜6種のみなし仕入率：売上税額78,000（税抜100万）", () => {
  const rates = { 1: 90, 2: 80, 3: 70, 4: 60, 5: 50, 6: 40 };
  for (const [t, pct] of Object.entries(rates)) {
    assert.equal(DEEMED[t].rate, pct);
    const r = compare({ sales: 1000000, salesBasis: "excl", type: Number(t) });
    assert.equal(r.deemedRate, pct);
    const expect = Math.floor(((78000 * (100 - pct)) / 100) / 100) * 100; // 国税（百円未満切り捨て）
    assert.equal(m(r, "kani").national, expect, `第${t}種`);
  }
});

test("2割特例：税抜300万 → 売上税額234,000 → 46,800、地方 46,800×22/78=13,200、合計60,000", () => {
  const r = compare({ sales: 3000000, salesBasis: "excl", type: 5, year: "r8" });
  assert.equal(r.salesTax, 234000);
  assert.deepEqual([m(r, "special").national, m(r, "special").local, m(r, "special").total], [46800, 13200, 60000]);
});

test("還付：売上税抜100万・仕入税込550万 → 本則 −312,000、地方 −88,000", () => {
  const r = compare({ sales: 1000000, salesBasis: "excl", purchases: 5500000, purchasesBasis: "incl", type: 5 });
  assert.equal(r.purchTax, 390000);
  assert.deepEqual([m(r, "honsoku").national, m(r, "honsoku").local, m(r, "honsoku").total], [-312000, -88000, -400000]);
  assert.deepEqual(r.cheapest, ["honsoku"]);
});

test("0円・空欄・不正", () => {
  const z = compare({ sales: 0, salesBasis: "excl", type: 5 });
  assert.equal(z.valid, true);
  assert.deepEqual(z.methods.map((x) => x.total), [0, 0, 0]);
  assert.equal(compare({ type: 5 }).valid, false);
  assert.equal(compare({ sales: -1, type: 5 }).valid, false);
  assert.equal(compare({ sales: 100, type: 7 }).valid, false);
});

test("警告：5,000万円超・1,000万円超", () => {
  assert.equal(compare({ sales: 60000000, salesBasis: "excl", type: 5 }).warnings.length, 2);
  assert.equal(compare({ sales: 20000000, salesBasis: "excl", type: 5 }).warnings.length, 1);
  assert.equal(compare({ sales: 5000000, salesBasis: "excl", type: 5 }).warnings.length, 0);
});

// 国税庁 令和8年分の手引き・付表：「金額の計算においては、1円未満の端数を切り捨てる」→ 控除額を切り捨てる
test("2割特例の端数：控除額の1円未満を切り捨てる（売上税額2,496円 → 控除1,996円 → 差引500円）", () => {
  const r = compare({ sales: 32000, salesBasis: "excl", type: 5, year: "r8" });
  assert.equal(r.salesTax, 2496);
  assert.equal(m(r, "special").national, 500);
});

test("手引き（2割特例用）の計算例：売上6,609,330円 → 標準額6,008,000・売上税額468,624", () => {
  const r = compare({ sales: 6609330, salesBasis: "incl", type: 5, year: "r8" });
  assert.deepEqual([r.salesExcl, r.standard, r.salesTax], [6008481, 6008000, 468624]);
  // 手引きの例は返品13,678円を引いた454,946円が基礎。控除額の丸め方が同じことを確かめる
  assert.equal(Math.floor((454946 * 80) / 100), 363956);
  assert.equal(Math.floor((468624 - 363956 - 13678) / 100) * 100, 90900);
  // 返品がない場合：468,624×80%＝374,899.2→374,899、差引93,725→93,700、地方 93,700×22/78＝26,428→26,400
  assert.deepEqual([m(r, "special").national, m(r, "special").local], [93700, 26400]);
});

test("手引きの地方消費税の例：国税231,200→65,200（簡易課税用）、155,700→43,900（一般用）、90,900→25,600（2割特例用）", () => {
  // 差引税額がその額になる入力を作って確かめる（本則、売上税抜1,000万円＝780,000円）
  for (const [n, l] of [[231200, 65200], [155700, 43900], [90900, 25600]]) {
    const r = compare({ sales: 10000000, salesBasis: "excl", purchases: Math.ceil(((780000 - n) * 1100) / 78), purchasesBasis: "incl", type: 5 });
    assert.deepEqual([m(r, "honsoku").national, m(r, "honsoku").local], [n, l]);
  }
});

test("同じ額の方法は両方返す：第2種は2割特例と簡易課税、第3種は3割特例と簡易課税。第1種は簡易課税だけ", () => {
  const c = (type, year) => compare({ sales: 5500000, salesBasis: "incl", type, year }).cheapest;
  assert.deepEqual(c(2, "r8"), ["special", "kani"]);
  assert.deepEqual(c(3, "r9"), ["special", "kani"]);
  assert.deepEqual([c(1, "r8"), c(1, "r9"), c(2, "r9")], [["kani"], ["kani"], ["kani"]]);
  assert.deepEqual([c(3, "r8"), c(5, "r9")], [["special"], ["special"]]);
});

test("早見表・事業区分の表・冒頭・説明文がツールの計算と一致する", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/shouhizei-2wari/" + f, import.meta.url), "utf8");
  const html = read("body.html");
  const yen = (n) => n.toLocaleString("ja-JP");
  const run = (sales, year, type = 5) => compare({ sales, salesBasis: "incl", type, year });
  const rows = [...html.matchAll(/<tr data-sales="(\d+)"><td style="white-space:nowrap">(\d[\d,]*)万円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.equal(rows.length, 4);
  for (const [, s, man, ...v] of rows) {
    assert.equal(Number(man.replace(/,/g, "")) * 10000, Number(s));
    assert.deepEqual(v, [yen(m(run(Number(s), "r8"), "special").total), yen(m(run(Number(s), "r9"), "special").total), yen(m(run(Number(s), "r8"), "kani").total)]);
  }
  const types = [...html.matchAll(/<tr data-type="(\d)"><td>.*?<\/td><td class="num">(\d+)%<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)];
  assert.equal(types.length, 6);
  for (const [, t, pct, a, b] of types) {
    assert.equal(100 - DEEMED[t].rate, Number(pct));
    const word = (year) => {
      const r = run(5500000, year, Number(t));
      const d = m(r, "kani").total - m(r, "special").total;
      return d < 0 ? "<strong>少ない</strong>" : d === 0 ? "同じ" : "多い";
    };
    assert.deepEqual([a, b], [word("r8"), word("r9")]);
  }
  const meta = JSON.parse(read("meta.json"));
  for (const s of [meta.lead, meta.description]) assert.ok(s.includes("2割特例で100,000円") && s.includes("3割特例で150,000円"));
  assert.ok(meta.lead.startsWith("個人事業者の2割特例は令和8年分で終わり"));
  assert.ok(html.indexOf("令和8年分（2026年分）の申告が最後") < html.indexOf("<form"));
  assert.ok(html.includes("税務署か税理士に相談"));
});
