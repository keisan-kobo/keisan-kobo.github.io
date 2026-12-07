import test from "node:test";
import assert from "node:assert/strict";
import { calcKaigoIryou, roundYen } from "../src/tools/kaigo-iryou-hiyou/calc.js";

const empty12 = () => Array.from({ length: 12 }, () => ({}));
const monthly = (rows, extra = {}) => ({ mode: "monthly", persons: [{ name: "本人", months: rows, ...extra }] });

test("月ごと：月合計・年間合計・項目別（手計算）", () => {
  const months = empty12();
  months[0] = { medical: 3000, drug: 1500, transport: 800 }; // 5300
  months[1] = { medical: 2000, kaigo: 10000, supplies: 4000 }; // 16000
  months[11] = { other: 700 }; // 700
  const r = calcKaigoIryou(monthly(months));
  assert.equal(r.valid, true);
  assert.equal(r.monthTotals[0], 5300);
  assert.equal(r.monthTotals[1], 16000);
  assert.equal(r.monthTotals[2], 0);
  assert.equal(r.monthTotals[11], 700);
  assert.equal(r.annual, 22000);
  const by = Object.fromEntries(r.byCat.map((c) => [c.key, c]));
  assert.equal(by.medical.amount, 5000);
  assert.equal(by.kaigo.amount, 10000);
  assert.equal(by.drug.amount, 1500);
  assert.equal(by.transport.amount, 800);
  assert.equal(by.supplies.amount, 4000);
  assert.equal(by.other.amount, 700);
  assert.ok(Math.abs(by.kaigo.share - (10000 / 22000) * 100) < 1e-9);
  assert.equal(r.byCat.reduce((s, c) => s + c.amount, 0), r.annual);
  assert.ok(Math.abs(r.monthlyAvg - 22000 / 12) < 1e-9);
  assert.equal(roundYen(r.monthlyAvg), 1833);
  assert.equal(r.enteredMonths, 3);
  assert.ok(Math.abs(r.enteredAvg - 22000 / 3) < 1e-9);
});

test("1か月の平均モードは12倍", () => {
  const r = calcKaigoIryou({ mode: "average", persons: [{ avg: { medical: 5000, kaigo: 20000, drug: 3000 } }] });
  assert.equal(r.valid, true);
  assert.equal(r.annual, 28000 * 12);
  assert.equal(r.monthlyAvg, 28000);
  assert.deepEqual(r.monthTotals, Array(12).fill(28000));
  assert.equal(r.enteredMonths, 12);
  assert.equal(r.enteredAvg, 28000);
});

test("複数人：人ごと・全体の合計", () => {
  const a = empty12();
  a[0] = { medical: 1000 };
  const b = empty12();
  b[0] = { kaigo: 2500 };
  b[5] = { drug: 500 };
  const r = calcKaigoIryou({
    mode: "monthly",
    persons: [
      { name: "父", months: a },
      { name: "", months: b },
    ],
  });
  assert.equal(r.valid, true);
  assert.equal(r.persons[0].name, "父");
  assert.equal(r.persons[1].name, "2人目");
  assert.equal(r.persons[0].annual, 1000);
  assert.equal(r.persons[1].annual, 3000);
  assert.equal(r.annual, 4000);
  assert.equal(r.monthTotals[0], 3500);
  assert.equal(r.monthTotals[5], 500);
  assert.equal(r.enteredMonths, 2);
});

test("空欄と0：合計は同じ、入力した月の数だけ違う", () => {
  const m1 = empty12();
  m1[0] = { medical: 1200 };
  m1[1] = { medical: 0 };
  const r = calcKaigoIryou(monthly(m1));
  assert.equal(r.annual, 1200);
  assert.equal(r.enteredMonths, 2); // 0 を入れた月は数える
  assert.equal(r.enteredAvg, 600);
  const m2 = empty12();
  m2[0] = { medical: 1200, drug: NaN, other: undefined, kaigo: null };
  const r2 = calcKaigoIryou(monthly(m2));
  assert.equal(r2.enteredMonths, 1); // 空欄は数えない
});

test("すべて空欄はエラー、全部0は有効で割合なし", () => {
  assert.equal(calcKaigoIryou(monthly(empty12())).valid, false);
  const z = empty12();
  z[3] = { medical: 0 };
  const r = calcKaigoIryou(monthly(z));
  assert.equal(r.valid, true);
  assert.equal(r.annual, 0);
  assert.equal(r.byCat[0].share, null);
});

test("負の数・無限大・巨大な値・不正な型はエラー", () => {
  for (const bad of [-1, -0.01, Infinity, 2e9, "100"]) {
    const m = empty12();
    m[4] = { drug: bad };
    const r = calcKaigoIryou(monthly(m));
    assert.equal(r.valid, false, String(bad));
    assert.match(r.reason, /5月/);
  }
  assert.equal(calcKaigoIryou({ mode: "average", persons: [{ avg: { medical: -5 } }] }).valid, false);
  assert.equal(calcKaigoIryou({ mode: "x", persons: [{}] }).valid, false);
  assert.equal(calcKaigoIryou({ mode: "monthly", persons: [] }).valid, false);
  assert.equal(calcKaigoIryou({ mode: "monthly", persons: [{ months: [] }] }).valid, false);
  assert.equal(calcKaigoIryou({ mode: "monthly", persons: Array(4).fill({ months: empty12() }) }).valid, false);
});

test("小数：銭（小数第2位）で集計し、誤差を出さない", () => {
  const m = empty12();
  m[0] = { medical: 0.1, drug: 0.2 };
  const r = calcKaigoIryou(monthly(m));
  assert.equal(r.annual, 0.3); // 0.1+0.2 の誤差なし
  const m2 = empty12();
  m2[0] = { medical: 1000.5, drug: 1000.5 };
  const r2 = calcKaigoIryou(monthly(m2));
  assert.equal(r2.annual, 2001);
  assert.equal(roundYen(1000.5), 1001); // 表示は四捨五入
  const m3 = empty12();
  m3[0] = { medical: 1.004, drug: 1.005 }; // 1.00 と 1.01（銭に丸める。1.005 は浮動小数で1.00499…のため1.00 になりうる）
  const r3 = calcKaigoIryou(monthly(m3));
  assert.ok(r3.annual >= 2 && r3.annual <= 2.01);
});
