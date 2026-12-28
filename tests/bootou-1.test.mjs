// 題名の質問の答え（冒頭・説明文）と早見表が、calc.js の計算と合うかを見張る・1日目の4ページ
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as tt from "../src/tools/transfer-time/calc.js";
import * as bat from "../src/tools/tool-battery-wh/calc.js";
import * as mon from "../src/tools/monitor-size/calc.js";
import * as ups from "../src/tools/ups-runtime/calc.js";

const read = (t, f) => fs.readFileSync(new URL(`../src/tools/${t}/${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const meta = (t) => JSON.parse(read(t, "meta.json"));
/** 早見表の中身。[行][列]（注の小さい字は残し、タグだけ外す） */
const cells = (t) => [...read(t, "body.html").match(/<table id="hayami-table">[\s\S]*?<\/table>/)[0].matchAll(/<tr>(<td[\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, "")));
const has = (t, list) => { const { lead, description } = meta(t); for (const s of [lead, description]) for (const x of list) assert.ok(s.includes(x), `${t}: ${x}`); };

test("transfer-time：手計算 1GB・1Gbps は8秒、60%で13.3秒", () => {
  const rows = cells("transfer-time");
  assert.deepEqual(rows.map((r) => r[0]), ["1GB", "5GB", "10GB", "20GB", "50GB", "100GB", "500GB", "1TB"]);
  for (const r of rows) {
    const [, n, u] = r[0].match(/^(\d+)(GB|TB)$/);
    assert.deepEqual(r.slice(1), [100, 1000, 2500, 10000].map((mbps) => tt.formatDuration(tt.transferSeconds(Number(n), u, mbps, "Mbps", 60))));
  }
  assert.deepEqual([rows[0][2], rows[0][1], rows[5][2]], ["13.3秒", "2分13秒", "22分13秒"]); // 8÷0.6、80÷0.6、800÷0.6
  has("transfer-time", ["理論上", "8秒", "実効率60%（仮の目安）", "約13秒"]);
  assert.ok(meta("transfer-time").lead.includes("約2分13秒") && meta("transfer-time").description.includes("100GBは約22分"));
});

test("tool-battery-wh：Wh＝V×Ah", () => {
  const rows = cells("tool-battery-wh");
  assert.equal(rows.length, 8);
  for (const r of rows) assert.deepEqual(r.slice(1), [10.8, 14.4, 18, 36].map((v) => `${bat.batteryWh(v, parseFloat(r[0]))}Wh`));
  has("tool-battery-wh", ["18V 6.0Ah", "108Wh", "18V 5.0Ahは90Wh", "144Wh"]);
  assert.deepEqual([bat.batteryWh(18, 6), bat.batteryWh(18, 5), bat.batteryWh(36, 4)], [108, 90, 144]);
});

test("monitor-size：16:9 の幅・高さ・ppi。古い小さな表は残っていない", () => {
  const rows = cells("monitor-size");
  assert.deepEqual(rows.map((r) => parseInt(r[0])), [22, 24, 27, 28, 32, 40, 43]);
  for (const r of rows) {
    const d = parseInt(r[0]), z = mon.screenSize(d, 16, 9);
    assert.deepEqual(r.slice(1).map(Number), [z.widthCm, z.heightCm, mon.pixelDensity(2560, 1440, d).ppi, mon.pixelDensity(3840, 2160, d).ppi].map((x) => Number(x.toFixed(1))));
  }
  const s = (d, a = 16, b = 9) => { const z = mon.screenSize(d, a, b); return `${z.widthCm.toFixed(1)}×${z.heightCm.toFixed(1)}cm`; };
  has("monitor-size", [`約${s(24)}`, `約${s(32)}`]);
  assert.ok(meta("monitor-size").description.includes(`約${s(27)}`) && meta("monitor-size").lead.includes("幅約59.8cm×高さ約33.6cm"));
  const body = read("monitor-size", "body.html");
  assert.ok(body.includes(`34インチの21:9は約${s(34, 21, 9)}`));
  assert.equal(body.split("<table").length - 1, 1);
});

test("ups-runtime：108Wh・100W は44分、劣化で22分。長めに出る注意が冒頭にある", () => {
  const rows = cells("ups-runtime");
  assert.deepEqual(rows.map((r) => r[0]), ["30W", "50W", "100W", "150W", "200W", "300W"]);
  const t = (batteryWh, loadW, health) => ups.formatMinutes(ups.runtimeMinutes({ batteryWh, loadW, health }).minutes);
  for (const r of rows) assert.deepEqual(r.slice(1), [[108, 1], [108, 0.5], [204, 1], [204, 0.5]].map(([wh, h]) => t(wh, parseInt(r[0]), h)));
  assert.deepEqual(rows[2].slice(1, 3), ["44分", "22分"]); // 108×0.8×0.85÷100×60＝44.06
  has("ups-runtime", ["約44分", "約22分", "長く出"]);
  assert.match(meta("ups-runtime").lead, /2倍以上長く出た例/);
  // 「2倍以上」の根拠は、本文にあるオムロンの表（204Wh・600W で5.5分）
  assert.ok(ups.runtimeMinutes({ batteryWh: 204, loadW: 600 }).minutes / 5.5 > 2);
  for (const a of meta("ups-runtime").amazon.filter((x) => x.q.startsWith("UPS"))) assert.match(a.q, /正弦波/);
});
