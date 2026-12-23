import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kyujiki, daysText, perLiter, G_PER_L } from "../src/tools/kyujiki-nannichi/calc.js";

const base = { mode: "l", tank: 4, gPerL: 440, perCat: 60, cats: 1, meals: 4, step: 5 };

test("手計算3例", () => {
  assert.equal(daysText(kyujiki(base).days), "約29日分"); // 1760÷60＝29.3
  assert.equal(daysText(kyujiki({ ...base, gPerL: perLiter(90, 200) }).days), "約30日分"); // 450g/L、1800÷60
  assert.equal(daysText(kyujiki({ ...base, mode: "kg", tank: 1.8, cats: 2 }).days), "約15日分");
});

test("1回の量と刻み", () => {
  assert.equal(kyujiki(base).fit, true); // 15g・5g刻み
  const r = kyujiki({ ...base, step: 10 });
  assert.deepEqual([r.fit, r.down, r.short, r.up, r.over, r.spread], [false, 10, 20, 20, 20, true]);
  assert.equal(kyujiki({ ...base, step: 10, meals: 3 }).fit, true);
  const s = kyujiki({ ...base, step: 15, perCat: 50, meals: 5 }); // 10g を15g刻み：下は出せない
  assert.deepEqual([s.down, s.up, s.over, s.spread], [0, 15, 25, false]);
  assert.equal(kyujiki({ ...base, perCat: 60.01 }).fit, true); // 0g足りない、と出さない
  assert.equal(kyujiki({ ...base, step: 0.1, perCat: 1.2 }).fit, true); // 小数の誤差
});

test("境目：1日分ちょうどと、足りないとき", () => {
  assert.equal(daysText(kyujiki({ ...base, mode: "kg", tank: 0.06 }).days), "約1日分");
  assert.equal(daysText(kyujiki({ ...base, mode: "kg", tank: 0.059 }).days), "1日分に足りません");
});

test("おかしな値", () => {
  for (const x of [{ tank: 0 }, { tank: NaN }, { gPerL: NaN }, { perCat: 0 }, { cats: 1.5 }, { cats: 0 }, { meals: 0 }, { meals: 2.5 }, { step: 0 }, { tank: 4000 }, { tank: 1e308 }, { mode: "kg", tank: 1800 }, { gPerL: 4500 }, { perCat: 1001 }, { cats: 31 }, { meals: 25 }, { step: 501 }]) assert.equal(kyujiki({ ...base, ...x }).valid, false);
  assert.equal(kyujiki({ ...base, mode: "kg", tank: 2, gPerL: NaN }).valid, true);
});

test("1Lの重さが、公式の3機種の幅になっている", () => {
  assert.ok(Math.abs(1500 / 4.5 - G_PER_L.low) < 5);
  for (const x of [2200 / 4.5, 1330 / 3]) assert.ok(x > G_PER_L.low && x < G_PER_L.high);
  assert.equal(1800 / 3.6, G_PER_L.high);
});

test("早見表・冒頭の数字が計算と同じ", () => {
  const read = (f) => readFileSync(new URL("../src/tools/kyujiki-nannichi/" + f, import.meta.url), "utf8");
  const days = (tank, perCat, gPerL) => Math.floor(kyujiki({ ...base, tank, perCat, gPerL }).days + 1e-9);
  const t = read("body.html").match(/id="hayami-table"[\s\S]*?<\/table>/)[0];
  const rows = [...t.matchAll(/<tr><td>(\d+)L.*?<\/tr>/g)].map((m) => [Number(m[1]), ...[...m[0].matchAll(/(\d+)〜(\d+)日/g)].map((c) => [Number(c[1]), Number(c[2])])]);
  assert.deepEqual(rows, [2, 3, 4, 5, 7].map((l) => [l, ...[40, 60, 80, 120].map((d) => [days(l, d, G_PER_L.low), days(l, d, G_PER_L.high)])]));
  const m = JSON.parse(read("meta.json"));
  for (const x of [m.lead, m.description]) assert.ok(x.includes("約22〜33日分") && x.includes("約11〜16日分"));
  assert.deepEqual([days(4, 60, 330), days(4, 60, 500), days(4, 120, 330), days(4, 120, 500)], [22, 33, 11, 16]);
});
