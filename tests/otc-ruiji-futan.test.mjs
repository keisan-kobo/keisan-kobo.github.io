import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { burden, points, specialFee, round10, unitOf, quarterOf } from "../src/tools/otc-ruiji-futan/calc.js";
import { DRUGS, SOURCE_COUNT } from "../src/tools/otc-ruiji-futan/drugs.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/otc-ruiji-futan/" + f, import.meta.url), "utf8");
const daily = (price, quarter, perDay, days, size = 1) => ({ price, quarter, size, way: "daily", perDay, days });
const total = (price, quarter, t, size = 1) => ({ price, quarter, size, way: "total", total: t });
const one = (it, o = {}) => burden({ rate: 30, items: [it], ...o });

test("厚労省 事務連絡の計算例①：16.50円・1日2錠30日分・3割 → 250円＋180円＝430円", () => {
  const r = one(daily(16.5, 4.13, 2, 30));
  assert.equal(r.valid, true);
  assert.deepEqual([r.special, r.afterPoints, r.insured, r.newPay], [250, 60, 180, 430]);
});

test("厚労省 事務連絡の計算例②：11.90円/g・25g×2本・3割 → 150円＋140円＝290円", () => {
  const r = one(total(11.9, 2.98, 50));
  assert.deepEqual([r.special, r.afterPoints, r.insured, r.newPay], [150, 45, 140, 290]); // 135円→140円
});

test("厚労省の概要資料の例：解熱鎮痛薬5日分（3割）50円→70円", () => {
  const r = one(daily(10.5, 2.63, 3, 5));
  assert.deepEqual([r.nowPay, r.newPay], [50, 70]);
});

test("点数：15円以下1点、15円を超えると10円またはその端数ごとに1点", () => {
  for (const [y, p] of [[0.1, 1], [15, 1], [15.01, 2], [25, 2], [25.01, 3], [24.74, 2], [35, 3], [446, 45], [43.8, 4]]) assert.equal(points(y), p, String(y));
  assert.equal(points(12.5 * 2), 2); // ちょうど25円
  assert.equal(points(0.1 * 150), 1); // 浮動小数点の誤差で15円を超えない
});

test("端数：追加の負担は10円未満なら10円、ほかは5円で分ける。自己負担も5円で分ける", () => {
  for (const [y, v] of [[0.5, 10], [9.99, 10], [10, 10], [14.99, 10], [15, 20], [247.8, 250], [149, 150], [244.99, 240]]) assert.equal(specialFee(y), v, String(y));
  for (const [y, v] of [[135, 140], [134, 130], [3, 0], [5, 10]]) assert.equal(round10(y), v);
});

test("薬価21.9円・1日2錠30日分・3割：360円→600円", () => {
  const r = one(daily(21.9, 5.48, 2, 30));
  assert.deepEqual([r.nowPay, r.insured, r.special, r.newPay, r.diff], [360, 270, 330, 600, 240]);
});

test("同じ処方箋の薬は、追加の負担を足してから端数を処理する", () => {
  const a = daily(10, 2.5, 1, 3); // 7.5円
  const b = daily(10, 2.5, 1, 1); // 2.5円
  assert.equal(one(a).special + one(b).special, 20);
  assert.equal(burden({ rate: 30, items: [a, b] }).special, 10);
});

test("対象外なら追加の負担はなく、今までと同じ額", () => {
  const r = one(daily(21.9, 5.48, 2, 30), { exempt: true });
  assert.deepEqual([r.special, r.newPay, r.nowPay, r.diff], [0, 360, 360, 0]);
});

test("規格：薬価が10mL・10gあたりの薬は、量を割って計算する", () => {
  assert.deepEqual(unitOf("60mg1錠"), { size: 1, unit: "錠" });
  assert.deepEqual(unitOf("0.05%1mL"), { size: 1, unit: "mL" });
  assert.deepEqual(unitOf("10mL"), { size: 10, unit: "mL" });
  assert.deepEqual(unitOf("10cm×14cm1枚"), { size: 1, unit: "枚" });
  assert.deepEqual(unitOf("5mg5mL1瓶"), { size: 1, unit: "瓶" });
  assert.equal(one(total(20, 5, 100, 10)).special, 50); // 100mL＝10単位×5円
});

test("対象薬リスト：品目数、4分の1の丸め、規格の読み取り", () => {
  const all = Object.values(DRUGS).flat();
  assert.equal(SOURCE_COUNT, 1042);
  assert.equal(all.length, 1032); // 品名・規格・薬価がまったく同じ行は1つにまとめた
  const odd = [];
  for (const [name, spec, price, q] of all) {
    const u = unitOf(spec);
    assert.ok(["錠", "g", "mL", "枚", "瓶", "個", "カプセル"].includes(u.unit), name + spec);
    const want = u.size === 1 ? quarterOf(price) : Math.round(Math.round(price * 2.5 * 1e6) / 1e6) / 10;
    if (Math.abs(want - q) > 1e-9) odd.push(name);
  }
  assert.deepEqual(odd, ["サリチル酸絆創膏(統一名)", "スピール膏M"]); // 21枚入りの2品だけ、リストの値が小数第2位まで（リストの値を使う）
  assert.equal(quarterOf(16.5), 4.13);
  assert.equal(quarterOf(63), 15.75);
});

test("入力チェック", () => {
  const ok = daily(10, 2.5, 1, 14);
  assert.equal(burden({ rate: 25, items: [ok] }).valid, false);
  assert.equal(burden({ rate: 30, items: [] }).valid, false);
  for (const bad of [{ price: 0 }, { price: "" }, { perDay: 0 }, { perDay: "" }, { days: 0 }, { days: 1.5 }, { days: 366 }, { way: "total", total: "" }, { way: "total", total: 0 }])
    assert.equal(one({ ...ok, ...bad }).valid, false, JSON.stringify(bad));
});

test("早見表・冒頭・説明文・本文の例がツールの計算と一致し、薬価はリストにある", () => {
  const html = read("body.html");
  const all = Object.values(DRUGS).flat();
  const rows = [...html.matchAll(/<tr data-p="([\d.]+)" data-q="([\d.]+)" (?:data-n="(\d+)" data-t="(\d+)"|data-a="(\d+)")><td>.*?薬価([\d.]+)円.*?<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.equal(rows.length, 8);
  const yen = (n) => n.toLocaleString("ja-JP");
  for (const [, p, q, n, t, a, label, now, after] of rows) {
    assert.equal(p, label);
    assert.ok(all.some((d) => d[2] === Number(p) && d[3] === Number(q)));
    const r = one(a ? total(Number(p), Number(q), Number(a)) : daily(Number(p), Number(q), Number(n), Number(t)));
    assert.deepEqual([now, after], [yen(r.nowPay), yen(r.newPay)]);
  }
  const m = JSON.parse(read("meta.json"));
  const r = one(daily(10.8, 2.7, 2, 30));
  assert.ok(m.lead.includes(`${r.nowPay}円から${r.newPay}円`) && m.description.includes(`${r.nowPay}円→${r.newPay}円`));
});

test("書き方：医師の判断・含まない費用・消費税を書き、商品リンクや受診をやめるすすめを入れない", () => {
  const html = read("body.html");
  const m = JSON.parse(read("meta.json"));
  assert.ok(html.indexOf("医師が判断します") < html.indexOf("<form"));
  assert.ok(html.includes("必要な受診はこれまでどおりできます"));
  assert.ok(read("ui.js").includes("診察料・処方箋料・薬局の調剤の手数料は含みません"));
  assert.ok(html.includes("追加の負担にも、消費税はかからない扱いです") && html.includes("追加の負担も、医療費控除の対象になります"));
  for (const s of [html, JSON.stringify(m)]) assert.ok(s.includes("https://www.mhlw.go.jp/content/001786653.pdf")); // 2026-12-25 の事務連絡
  for (const s of [html, JSON.stringify(m), read("ui.js")]) assert.ok(!/非課税になる方向|法律の改正はこれから|法律が成立/.test(s));
  assert.ok(!html.includes("消費税の扱いは決まって"));
  for (const s of [html, JSON.stringify(m)]) {
    assert.ok(s.includes("がん、指定難病、小児慢性特定疾病の治療に関連して使う")); // 「など」を付けない（対象はこの3つ）
    assert.ok(s.includes("リフィル処方箋の2回目以降も同じです"));
  }
  assert.equal(m.amazon, undefined);
  assert.equal(m.amazonNear, undefined);
  for (const w of ["お得", "市販薬のほうが安い", "市販薬にかえ", "節約"]) assert.ok(!(html + JSON.stringify(m)).includes(w), w);
});
