// 検索の説明文に入れた答えの数字が、計算と早見表に合うかを見張る（2026-12-23）
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { kerosene } from "../src/tools/toyu-nissuu/calc.js";
import { compare, breakEvenCop, DEFAULTS } from "../src/tools/danbou-hikaku/calc.js";
import * as nisa from "../src/tools/nisa-waku/calc.js";
import { MAX_MONTHS } from "../src/tools/kenpo-taishokugo/calc.js";

const read = (s, f) => fs.readFileSync(new URL(`../src/tools/${s}/${f}`, import.meta.url), "utf8");
const desc = (s) => JSON.parse(read(s, "meta.json")).description;
const has = (s, list) => list.forEach((x) => assert.ok(s.includes(x), x));

test("toyu-nissuu：18Lの日数と1Lの時間（手計算 18÷0.36÷8＝6.25、÷5＝10、18÷0.243÷8＝9.26、1÷0.36＝2.78）", () => {
  const d = desc("toyu-nissuu");
  const body = read("toyu-nissuu", "body.html");
  const days = (lph, h) => (Math.round(kerosene({ tankL: 18, fuelLph: lph, hoursPerDay: h }).days * 10 + 1e-9) / 10).toFixed(1);
  has(d, [`1日8時間使うと約${days(0.36, 8)}日`, `5時間なら${Number(days(0.36, 5))}日`, `0.243L/hなら8時間で約${days(0.243, 8)}日`, `1Lは0.36L/hで約${(1 / 0.36).toFixed(1)}時間`]);
  for (const [lph, h] of [[0.36, 8], [0.36, 5], [0.243, 8]]) assert.match(body, new RegExp(`data-lph="${lph}" data-hours="${h}">.*?>${days(lph, h)} 日<`));
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.36, hoursPerDay: 8 }).days, 6.25);
});

test("danbou-hikaku：2kWの1時間の費用と境目のCOP", () => {
  const d = desc("danbou-hikaku");
  const r = compare({ ...DEFAULTS });
  const h = (k) => Math.round(r.rows.find((x) => x.key === k).perHour);
  assert.equal(DEFAULTS.powerKw, 2);
  has(d, [`エアコン（COP${DEFAULTS.cop}）約${h("aircon")}円`, `灯油約${h("kerosene")}円`, `都市ガス約${h("citygas")}円`, `電気ヒーター${h("electric")}円`, `電気${DEFAULTS.elecPrice}円/kWh・灯油${DEFAULTS.keroPrice}円/L`]);
  has(d, [`COP約${breakEvenCop(DEFAULTS.elecPrice, r.rows.find((x) => x.key === "kerosene").perKwh).toFixed(1)}未満`]);
});

test("nisa-waku・kenpo-taishokugo：制度の値が計算の定数・本文と合う", () => {
  const man = (n) => (n / 10000).toLocaleString("ja-JP") + "万円";
  has(desc("nisa-waku"), [`年${man(nisa.ANNUAL_TOTAL)}`, `つみたて${man(nisa.TSUMITATE_ANNUAL)}`, `成長${man(nisa.GROWTH_ANNUAL)}`, `生涯${man(nisa.LIFETIME_TOTAL)}`, `うち成長${man(nisa.LIFETIME_GROWTH)}`]);
  const k = desc("kenpo-taishokugo");
  has(k, ["協会けんぽの", "退職日の翌日から20日以内", `最長${MAX_MONTHS / 12}年`, "2倍（上限あり）"]);
  has(read("kenpo-taishokugo", "body.html"), ["退職日の翌日から20日以内", "2倍になります", "上限があります"]);
});
