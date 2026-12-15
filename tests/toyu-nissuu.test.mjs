import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { kerosene, HEATERS, DEFAULT_TANK_L, CAN_L, roundTo } from "../src/tools/toyu-nissuu/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("手計算（ページ初期値・本文の例）：18L、0.36L/h、1台、8h/日、30日、144.3円/L", () => {
  const r = kerosene({ tankL: 18, fuelLph: 0.36, hoursPerDay: 8, units: 1, monthDays: 30, pricePerL: 144.3 });
  assert.equal(r.valid, true);
  close(r.hours, 50); // 18 / 0.36
  close(r.days, 6.25);
  close(r.dayL, 2.88);
  close(r.monthL, 86.4);
  close(r.monthCansExact, 4.8);
  assert.equal(r.monthCans, 5);
  close(r.dayCost, 2.88 * 144.3);
  close(r.monthCost, 86.4 * 144.3); // 12,467.52
  close(r.tankCost, 18 * 144.3); // 2,597.4
});

test("台数：2台なら同じ灯油は半分の時間でなくなる", () => {
  const a = kerosene({ tankL: 18, fuelLph: 0.36, hoursPerDay: 8, units: 1 });
  const b = kerosene({ tankL: 18, fuelLph: 0.36, hoursPerDay: 8, units: 2 });
  close(b.hours, a.hours / 2);
  close(b.monthL, a.monthL * 2);
});

test("公式仕様の表：燃焼継続時間（カタログ）とタンク÷燃料消費量が合う（コロナ FH-CP25Y 3.6L、0.243〜0.064L/h → 14.8〜56.3h）", () => {
  const cp = HEATERS.find((h) => h.key === "corona-fhcp25y");
  assert.equal(roundTo(cp.tankL / cp.maxLph, 1), 14.8);
  assert.equal(roundTo(cp.tankL / cp.minLph, 1), 56.3);
  const d = HEATERS.find((h) => h.key === "dainichi-fw66l"); // 9.0L, 0.642〜0.130 → 14.0〜69.2h
  assert.equal(roundTo(d.tankL / d.maxLph, 1), 14.0);
  assert.equal(roundTo(d.tankL / d.minLph, 1), 69.2);
  const e = HEATERS.find((h) => h.key === "dainichi-fx32er"); // 5.0L, 0.311〜0.072 → 16.1〜69.4h
  assert.equal(roundTo(e.tankL / e.maxLph, 1), 16.1);
  assert.equal(roundTo(e.tankL / e.minLph, 1), 69.4);
});

test("価格が空欄なら金額は出さない／缶の本数は切り上げ", () => {
  const r = kerosene({ tankL: 18, fuelLph: 0.5, hoursPerDay: 10 });
  assert.equal(r.hasPrice, false);
  assert.equal(r.dayCost, null);
  close(r.monthL, 150);
  assert.equal(r.monthCans, 9); // 8.33 → 9
  assert.equal(DEFAULT_TANK_L, 18);
  assert.equal(CAN_L, 18);
  // ちょうど割り切れるときは増えない（0.6L/h×10h×30日＝180L＝10缶）
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.6, hoursPerDay: 10 }).monthCans, 10);
});

test("入力チェック", () => {
  assert.equal(kerosene({ fuelLph: 0.3, hoursPerDay: 5 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0, hoursPerDay: 5 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 25 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 5, units: 0 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 5, units: 1.5 }).valid, false);
  assert.equal(kerosene({ tankL: 18, fuelLph: 0.3, hoursPerDay: 5, pricePerL: -1 }).valid, false);
  assert.equal(kerosene({ tankL: "あ", fuelLph: 0.3, hoursPerDay: 5 }).valid, false);
});

test("早見表（静的HTML）の値がツールの計算と一致し、消費量は公式仕様の表にある", () => {
  const html = fs.readFileSync(new URL("../src/tools/toyu-nissuu/body.html", import.meta.url), "utf8");
  const rows = [...html.matchAll(/<tr data-lph="([\d.]+)" data-hours="(\d+)"><td>(\d+)時間<\/td><td class="num">([\d.]+) L<\/td><td class="num">([\d.]+) 日<\/td><td class="num">([\d.]+) 日<\/td><\/tr>/g)];
  assert.equal(rows.length, 16); // 消費量4通り × 3・5・8・12時間
  assert.equal(new Set(rows.map((r) => r[1] + "/" + r[2])).size, 16);
  for (const [, lph, hours, label, dayL, d18, d20] of rows) {
    assert.equal(label, hours);
    assert.ok(HEATERS.some((h) => h.maxLph === Number(lph) || h.minLph === Number(lph)), lph);
    const a = kerosene({ tankL: 18, fuelLph: Number(lph), hoursPerDay: Number(hours) });
    const b = kerosene({ tankL: 20, fuelLph: Number(lph), hoursPerDay: Number(hours) });
    assert.equal(dayL, roundTo(a.dayL, 2).toFixed(2));
    assert.equal(d18, roundTo(a.days, 1).toFixed(1));
    assert.equal(d20, roundTo(b.days, 1).toFixed(1));
  }
  // 見出し行の消費量・機種・最大／最小が公式仕様の表と合う
  const heads = [...html.matchAll(/scope="rowgroup">([\d.]+) L\/h（(\S+) (\S+) の(最大|最小)(・生産終了品)?）/g)];
  assert.equal(heads.length, 8); // 18L・20L の表と 1L・10L の表に4つずつ
  for (const [, lph, maker, model, mode, end] of heads) {
    const h = HEATERS.find((x) => x.maker === maker && x.model === model);
    assert.equal(Number(lph), mode === "最大" ? h.maxLph : h.minLph);
    assert.equal(Boolean(end), Boolean(h.discontinued));
  }
});

test("1L・10L の表と文・FAQ がツールの計算と一致する", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/toyu-nissuu/" + f, import.meta.url), "utf8");
  const html = read("body.html");
  const faq = JSON.parse(read("meta.json")).faq;
  const c = (tankL, fuelLph, hoursPerDay) => kerosene({ tankL, fuelLph, hoursPerDay });
  const s = (n) => roundTo(n, 1).toFixed(1);
  const rows = [...html.matchAll(/scope="rowgroup">([\d.]+) L\/h（(\S+) (\S+) の(最大|最小)(・生産終了品)?）<\/th><\/tr>\n<tr data-small-lph="([\d.]+)"><td class="num">([\d.]+) 時間<\/td><td class="num">([\d.]+) 時間<\/td><td class="num">([\d.]+) 日<\/td><td class="num">([\d.]+) 日<\/td><\/tr>/g)];
  assert.equal(rows.length, 4);
  for (const [, label, maker, model, mode, end, lph, h1, h10, d5, d8] of rows) {
    assert.equal(lph, label);
    const h = HEATERS.find((x) => x.maker === maker && x.model === model);
    const l = Number(lph);
    assert.equal(l, mode === "最大" ? h.maxLph : h.minLph);
    assert.equal(Boolean(end), Boolean(h.discontinued));
    assert.deepEqual([h1, h10, d5, d8], [s(c(1, l, 8).hours), s(c(10, l, 8).hours), s(c(10, l, 5).days), s(c(10, l, 8).days)]);
  }
  assert.ok(html.includes(`1L で約${s(c(1, 0.36, 8).hours)}時間、10L で約${s(c(10, 0.36, 8).hours)}時間です。10L は、1日8時間なら約${s(c(10, 0.36, 8).days)}日、5時間なら約${s(c(10, 0.36, 5).days)}日`));
  const a1 = faq.find((x) => x.q.includes("1リットルで")).a;
  for (const l of [0.36, 0.243, 0.072]) assert.ok(a1.includes(`${l}L/h なら約 ${s(c(1, l, 8).hours)} 時間`), String(l));
  const a10 = faq.find((x) => x.q.includes("10リットル")).a;
  for (const x of [`約 ${s(c(10, 0.36, 8).hours)} 時間`, `1日8時間使うと約 ${s(c(10, 0.36, 8).days)} 日`, `1日5時間なら約 ${s(c(10, 0.36, 5).days)} 日`]) assert.ok(a10.includes(x), x);
});
