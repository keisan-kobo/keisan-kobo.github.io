import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { compare, breakEvenCop, roundTo, DEFAULTS, MJ_PER_KWH } from "../src/tools/danbou-hikaku/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const row = (r, k) => r.rows.find((x) => x.key === k);

test("単位：1kWh＝3.6MJ", () => assert.equal(MJ_PER_KWH, 3.6));

test("既定値は公式資料の値（灯油 36.6MJ/L、東京ガス 45MJ/m3・184.03円/m3、LPG プロパン 51.24MJ/kg、1.99kg/m3、31円/kWh、灯油 148.4円/L）", () => {
  assert.equal(DEFAULTS.keroHeat, 36.6);
  assert.equal(DEFAULTS.gasHeat, 45);
  assert.equal(DEFAULTS.gasPrice, 184.03);
  assert.equal(DEFAULTS.lpgHeatMjKg, 51.24);
  assert.equal(DEFAULTS.lpgKgPerM3, 1.99);
  assert.equal(DEFAULTS.elecPrice, 31);
  assert.equal(DEFAULTS.keroPrice, 148.4);
});

test("手計算（本文の例）：灯油 148.4円/L÷(36.6/3.6)＝14.60円/kWh、電気ヒーター 31円、エアコン COP3 は 31/3＝10.33円", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  close(row(r, "kerosene").perKwh, 148.4 / (36.6 / 3.6));
  close(row(r, "kerosene").perKwh, 14.5967213114754, 1e-9);
  close(row(r, "electric").perKwh, 31);
  close(row(r, "aircon").perKwh, 31 / 3);
  close(row(r, "citygas").perKwh, 184.03 / (45 / 3.6)); // 14.7224
  close(row(r, "citygas").perKwh, 14.7224, 1e-9);
});

test("1時間あたり＝1kWh あたり×必要な暖房能力（2kW）", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  close(row(r, "electric").perHour, 62);
  close(row(r, "aircon").perHour, 62 / 3);
  close(row(r, "kerosene").perHour, 2 * 14.5967213114754, 1e-9);
});

test("LPガス：単価1,000円/m3、1.99kg/m3、51.24MJ/kg、効率100% → 1m3＝101.9676MJ → 35.31円/kWh", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: 1000 });
  const heatPerM3 = 1.99 * 51.24;
  close(heatPerM3, 101.9676);
  close(row(r, "lpg").perKwh, 1000 / (heatPerM3 / 3.6), 1e-9);
  assert.equal(Math.round(row(r, "lpg").perKwh * 100) / 100, 35.31);
});

test("効率を下げると費用が上がる（灯油 効率80%）", () => {
  const a = row(compare({ ...DEFAULTS }), "kerosene").perKwh;
  const b = row(compare({ ...DEFAULTS, keroEff: 80 }), "kerosene").perKwh;
  close(b, a / 0.8);
});

test("最安の判定と比：既定値ではエアコン(COP3)が最安、電気ヒーターは3倍", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  assert.equal(r.cheapestKey, "aircon");
  close(row(r, "aircon").ratio, 1);
  close(row(r, "electric").ratio, 3);
});

test("空欄の熱源は未入力として比べない／入力エラー", () => {
  const r = compare({ ...DEFAULTS, lpgPrice: "" });
  assert.equal(row(r, "lpg").status, "missing");
  const r2 = compare({ ...DEFAULTS, keroPrice: "" });
  assert.equal(row(r2, "kerosene").status, "missing");
  assert.equal(compare({ ...DEFAULTS, cop: 0 }).rows[0].status, "error");
  assert.equal(compare({ ...DEFAULTS, keroEff: 120 }).rows.find((x) => x.key === "kerosene").status, "error");
  assert.equal(compare({ ...DEFAULTS, powerKw: 0 }).valid, false);
  const r3 = compare({ ...DEFAULTS, powerKw: "" });
  assert.equal(row(r3, "electric").perHour, null);
});

const read = (f) => fs.readFileSync(new URL("../src/tools/danbou-hikaku/" + f, import.meta.url), "utf8");
const jp = (n, d = 0) => roundTo(n, d).toLocaleString("ja-JP", { minimumFractionDigits: d, maximumFractionDigits: d });

test("早見表（静的HTML）がツールの計算と一致し、安い順に並ぶ", () => {
  const rows = [...read("body.html").matchAll(/<tr data-key="(\w+)" data-cop="(\d*)"><td(?: style="white-space:nowrap")?>(.+?)<\/td><td class="num">([\d.,]+)円<\/td><td class="num">([\d.,]+)円<\/td><td class="num">([\d.,]+)円<\/td><td class="num">([\d.,]+)円<\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1] + r[2]).sort(), ["aircon2", "aircon3", "aircon4", "citygas", "electric", "kerosene"]);
  let prev = 0;
  for (const [, key, cop, name, kwh, hour, day, month] of rows) {
    const x = row(compare({ ...DEFAULTS, cop: cop ? Number(cop) : DEFAULTS.cop }), key);
    if (cop) assert.equal(name, `エアコン<br>COP ${cop}`);
    assert.deepEqual([kwh, hour, day, month], [jp(x.perKwh, 1), jp(x.perHour, 1), jp(x.perHour * 8), jp(x.perHour * 8 * 30)], name);
    assert.ok(x.perKwh >= prev, "安い順");
    prev = x.perKwh;
  }
});

test("境目の COP：手計算 31÷14.5967＝2.124（灯油）、31÷14.7224＝2.106（都市ガス）。境目で費用が同じになり、本文・説明文と合う", () => {
  const base = compare({ ...DEFAULTS });
  const k = breakEvenCop(DEFAULTS.elecPrice, row(base, "kerosene").perKwh);
  const g = breakEvenCop(DEFAULTS.elecPrice, row(base, "citygas").perKwh);
  close(k, 2.1238, 1e-3);
  close(g, 2.1056, 1e-3);
  close(row(compare({ ...DEFAULTS, cop: k }), "aircon").perKwh, row(base, "kerosene").perKwh);
  assert.ok(Number.isNaN(breakEvenCop(31, 0)));
  const body = read("body.html");
  const meta = JSON.parse(read("meta.json"));
  assert.ok(body.includes(`エアコンと灯油の境目は COP 約${jp(k, 1)}`));
  assert.ok(body.includes(`都市ガスとの境目も COP 約${jp(g, 1)}`));
  for (const s of [meta.description, meta.lead, meta.faq[0].a]) assert.ok(s.includes(`約${jp(k, 1)}`) && s.includes(`灯油${DEFAULTS.keroPrice}円/L`), s);
  for (const [key, d] of [["aircon", 1], ["kerosene", 1], ["electric", 0]]) assert.ok(meta.lead.includes(`約${jp(row(base, key).perHour, d)}円`), key);
  // 早見表の前提の文と初期値
  for (const s of [`電気 ${DEFAULTS.elecPrice}円/kWh`, `灯油 ${DEFAULTS.keroPrice}円/L`, `都市ガス ${DEFAULTS.gasPrice}円/m³`, `${DEFAULTS.powerKw}kW の熱`]) assert.ok(body.includes(s), s);
});
