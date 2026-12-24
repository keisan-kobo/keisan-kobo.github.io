import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcRow } from "../src/tools/kaden-tsumitate/calc.js";
import { calcMokuyasu } from "../src/tools/kyouikuhi-mokuyasu/calc.js";
import { calcShuzen } from "../src/tools/shuzen-tsumitate/calc.js";
import { compare } from "../src/tools/kuriage-hensai/calc.js";
import { simulate, standardCount } from "../src/tools/shougakukin-hensai/calc.js";
import { calcTsumitate, calcUntil18 } from "../src/tools/kyouikuhi-tsumitate/calc.js";

// 家計とローン3組目の点検（2026-12-25）の直し
const read = (p) => readFileSync(new URL("../src/tools/" + p, import.meta.url), "utf8");

test("家電の積立：使う年数は「買ってから」。冒頭の文も同じ言い方", () => {
  assert.equal(calcRow({ name: "洗濯機", price: "120000", years: "12", usedYears: "4" }).monthly, 1250);
  const lead = JSON.parse(read("kaden-tsumitate/meta.json")).lead;
  assert.ok(lead.includes("買ってから何年使うつもりか") && !lead.includes("あと何年"));
});

test("教育費：医歯系は6年で31,821,646円（6,210,481＋5,122,233×5）", () => {
  const u = (years) => calcMokuyasu({ university: { mode: "private", category: "ika", years } }).univTotal;
  assert.equal(u(6), 31821646);
  assert.equal(u(4), 21577180);
  assert.match(read("kyouikuhi-mokuyasu/ui.js"), /医学部・歯学部は6年です/);
});

test("修繕：基準年に交換する分は毎月額に入らないので、別に数える", () => {
  const row = { name: "給湯器", installYear: 2012, lifeYears: 15, cost: 400000 };
  const r = calcShuzen({ baseYear: 2027, balance: 0, monthly: 0, rows: [row] });
  assert.deepEqual([r.monthlySum, r.nowCount, r.nowCost, r.shortfallNow], [0, 1, 400000, 400000]);
  const over = calcShuzen({ baseYear: 2027, balance: 500000, monthly: 0, rows: [{ ...row, installYear: 2000 }, { ...row, installYear: 2020 }] });
  assert.deepEqual([over.nowCount, over.nowCost, over.shortfallNow], [1, 400000, 0]);
  assert.ok(over.monthlySum > 0);
  assert.equal(calcShuzen({ baseYear: 2027, balance: 0, monthly: 0, rows: [{ ...row, installYear: 2020 }] }).nowCount, 0);
  assert.equal(calcShuzen({ baseYear: 2027, balance: 0, monthly: 0, rows: [{ ...row, cost: 0 }] }).nowCount, 0);
});

test("繰上げ：点検の例の利息と、住宅ローン控除の文", () => {
  const r = compare({ principal: 30000000, years: 35, rate: 0.5, afterYears: 1, afterMonths: 0, prepay: 5000000 });
  assert.deepEqual([r.reduce.interestSaved, r.shorten.interestSaved, r.prepayMonth], [438051, 835460, 12]);
  assert.match(read("kuriage-hensai/ui.js"), /DEDUCTION_MONTHS = 156/);
});

test("奨学金：算出表の回数と月額（480万円は240回で26,914円、204回なら30,411円）", () => {
  const at = (principal, count) => simulate({ principal, rate: 3, count, startYear: 2027, startMonth: 10, grace: true }).payment;
  assert.equal(standardCount(4800000), 240);
  assert.equal(standardCount(3000000), 204); // 初期値では文が出ない
  assert.deepEqual([at(4800000, 240), at(4800000, 204), at(2400000, 180), at(2400000, 204)], [26914, 30411, 16769, 15205]);
});

test("教育費の積立：児童手当を18歳までの分だけにした額", () => {
  const p = { target: 3000000, saved: 500000, monthlyOther: 10000, months: 216 };
  assert.equal(calcTsumitate(p).monthly, 1575);
  const t = calcUntil18(p, 4);
  assert.deepEqual([t.teateYears, t.monthly], [14, 3797]); // (300万−50万−168万)÷216＝3,796.3
  assert.deepEqual([calcUntil18({ ...p, months: 24 }, 20).teateYears, calcUntil18({ ...p, months: 24 }, 20).monthly], [0, 104167]);
});
