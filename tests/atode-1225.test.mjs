// 2026-12-25 点検の「あとで」の直し（計算が変わった所）。記録は docs/verify/2026-12-25_atode-matome.md
import test from "node:test";
import assert from "node:assert/strict";
import { depreciate } from "../src/tools/genka-shoukyaku/calc.js";
import { shussanTeate } from "../src/tools/shussan-teate/calc.js";
import { jidouTeate } from "../src/tools/jidou-teate/calc.js";
import { estimate } from "../src/tools/kabu-zei/calc.js";
import { retirementTax } from "../src/tools/taishokukin-zei/calc.js";

test("減価償却：ソフトウエアは0円まで、有形の物は1円を残す（国税庁 No.2106）", () => {
  const p = { price: 300000, year: 2026, month: 1, life: 5, ratio: 100 };
  const a = depreciate({ ...p, intangible: true }).normal;
  assert.equal(a.total, 300000);
  assert.deepEqual(a.rows.map((r) => r.dep), [60000, 60000, 60000, 60000, 60000]);
  const b = depreciate(p).normal;
  assert.equal(b.total, 299999);
  assert.equal(b.rows.at(-1).dep, 59999);
});

test("出産手当金：出産のあとに休み始めたら、休んだ日から産後56日目まで。過ぎていたら出さない", () => {
  const p = { avgStd: 300000, dueDate: "2027-04-01" };
  assert.equal(shussanTeate(p).totalDays, 98);
  const r = shussanTeate({ ...p, leaveStart: "2027-04-11" }); // 産後10日目から。56−9＝47日
  assert.equal(r.preDays, 0);
  assert.equal(r.totalDays, 47);
  assert.equal(r.total, 6667 * 47);
  assert.equal(shussanTeate({ ...p, leaveStart: "2027-05-27" }).totalDays, 1); // 56日目
  assert.equal(shussanTeate({ ...p, leaveStart: "2027-05-28" }).valid, false);
});

test("児童手当：生まれた月は「来月分から」。2024年9月以前は計算しない", () => {
  assert.equal(jidouTeate({ births: ["2026-12"], base: "2026-12" }).perChild[0].band, "来月分から");
  assert.equal(jidouTeate({ births: ["2020-04"], base: "2024-09" }).valid, false);
  assert.equal(jidouTeate({ births: ["2020-04"], base: "2024-10" }).valid, true);
});

test("株の税金：損も繰越もなければ、切り捨ての差を「取り戻せる」と言わない", () => {
  assert.equal(estimate({ gainWithheld: 1000999 }).totalDiff, 0);
  assert.ok(estimate({ gainWithheld: 1000999, carry: 100000 }).totalDiff > 0);
  assert.ok(estimate({ gainWithheld: 1000000, gainOther: -500000 }).totalDiff > 0);
  assert.ok(estimate({ gainWithheld: 1000000, gainOther: 500000 }).totalDiff < 0);
});

test("退職金：勤続年数に月数（360）を入れたら止める", () => {
  assert.equal(retirementTax({ payment: 20000000, years: 360 }).valid, false);
  assert.equal(retirementTax({ payment: 20000000, years: 30 }).valid, true);
});
