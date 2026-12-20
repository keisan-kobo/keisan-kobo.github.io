// 静的に書いた早見表と「先に答え」の文が、calc.js の計算と一致するかを見張る（2026-12-21、実験 E15）
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as ppc from "../src/tools/portable-power-capacity/calc.js";
import * as denki from "../src/tools/denkidai/calc.js";
import * as solar from "../src/tools/solar-charge-time/calc.js";
import * as mah from "../src/tools/mah-wh/calc.js";

const read = (t, f) => fs.readFileSync(new URL(`../src/tools/${t}/${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const body = (t) => read(t, "body.html");
const meta = (t) => JSON.parse(read(t, "meta.json"));
const tbody = (html, id) => html.match(new RegExp(`<t(?:able|body) id="${id}">[\\s\\S]*?</t(?:able|body)>`))[0];
const trs = (s) => [...s.matchAll(/<tr[^>]*>(<td[\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]));
const jp = (n) => n.toLocaleString("ja-JP");
const r1 = (n) => (Math.round(n * 10) / 10).toFixed(1);

test("portable-power-capacity：早見表と冒頭の答え", () => {
  const html = body("portable-power-capacity");
  const rows = trs(tbody(html, "hayami-table"));
  assert.equal(rows.length, ppc.QUICK.length);
  ppc.QUICK.forEach((q, i) => {
    assert.ok(rows[i][0].startsWith(q.name) && rows[i][0].includes(q.cond));
    assert.deepEqual(rows[i].slice(1), ppc.QUICK_CAPS.map((c) => ppc.hoursText(ppc.runtimeHours(c, ppc.quickW(q), 0.8))));
  });
  // 手計算：1,000×0.8÷(300,000÷8,760)＝23.36、800÷32＝25、800÷55＝14.5、800÷1,500＝32分
  assert.deepEqual([rows[0][2], rows[1][2], rows[2][2], rows[6][2]], ["約23.4時間", "約25.0時間", "約14.5時間", "約32分"]);
  // 電気毛布の W は「1時間の電気代 ÷ 31円」から（1.0円→32W、1.7円→55W）
  assert.deepEqual([Math.round((1.0 / 31) * 1000), Math.round((1.7 / 31) * 1000)], [ppc.QUICK[1].w, ppc.QUICK[2].w]);
  assert.ok(html.includes(`1,000Whで約${(800 / ppc.RICE_WH).toFixed(1)}回`));
  const h = (i) => Math.round(ppc.runtimeHours(1000, ppc.quickW(ppc.QUICK[i]), 0.8));
  assert.ok(meta("portable-power-capacity").lead.includes(`冷蔵庫（年間300kWh）が約${h(0)}時間、電気毛布（敷き・強）が約${h(1)}時間、ノートパソコン（60W）が約${h(3)}時間`));
});

test("denkidai：季節の家電の表は、初めの値で JavaScript が描くものと同じ。満充電の表と冒頭の答え", () => {
  const html = body("denkidai");
  assert.ok(html.includes(`<tbody id="season-rows">\n${denki.seasonRowsHTML(31, 4, 30)}\n</tbody>`));
  for (const [id, v] of [["tariff", 31], ["hours", 4], ["mdays", 30]]) assert.match(html, new RegExp(`id="${id}"[^>]* value="${v}"`));
  const rows = trs(tbody(html, "charge-table"));
  assert.deepEqual(rows, [256, 512, 1024, 2048].map((w) => [`${jp(w)}Wh`, `約${r1(denki.chargeCost(w))}円`, `約${r1(denki.chargeCost(w, 0.2))}円`]));
  assert.equal(Math.round(denki.chargeCost(1024) * 100) / 100, 31.74);
  const lead = meta("denkidai").lead;
  assert.ok(lead.includes(`1時間使うと${denki.applianceCost({ watts: 1000, hoursPerDay: 1 }).hour}円`));
  assert.ok(lead.includes(`${jp(denki.roundTo(denki.applianceCost({ watts: 500, hoursPerDay: 4 }).month))}円`));
});

test("solar-charge-time：1日の発電量と、満充電までの日数の表", () => {
  const html = body("solar-charge-time");
  const P = [[100, 1], [200, 1], [100, 3]];
  const H = [3.4, 5, 5.5];
  const day = (w, n, h) => solar.dailyEnergyWh(solar.solarPower(w, n, solar.combinedCoef(0.8, 1), "").usedW, h);
  assert.deepEqual(trs(tbody(html, "hayami-table")).map((r) => r.slice(1)), P.map(([w, n]) => H.map((h) => `約${jp(Math.round(day(w, n, h)))}Wh`)));
  assert.deepEqual(trs(tbody(html, "days-table")).map((r) => r.slice(1)), P.map(([w, n]) => H.map((h) => `約${r1(solar.chargeDays(1024, day(w, n, h)))}日`)));
  assert.equal(Math.round(day(100, 1, 3.4)), 272); // 100×0.8×3.4
  assert.ok(meta("solar-charge-time").lead.includes("約272Wh、晴れた日の例で約400〜440Wh"));
  assert.ok(meta("solar-charge-time").lead.includes(`約${r1(solar.chargeDays(1024, day(100, 1, 5.5)))}〜${r1(solar.chargeDays(1024, day(100, 1, 3.4)))}日`));
});

test("mah-wh：早見表は初めの値（3.7V）で描くものと同じ。2027年からの100Wh の線", () => {
  const html = body("mah-wh");
  assert.ok(html.includes(`<tbody id="quick">\n${mah.quickRowsHTML(3.7)}\n</tbody>`));
  assert.deepEqual([27000, 27027, 27028, 30000].map((m) => mah.airlineOk(mah.mahToWh(m))), [true, true, false, false]);
  assert.deepEqual([mah.airlineOk(100), mah.airlineOk(100.0001), mah.airlineOk(NaN)], [true, false, false]);
  const m = meta("mah-wh");
  for (const s of [m.lead, m.description]) assert.ok(s.includes("10,000mAh") && s.includes(`${mah.mahToWh(10000)}Wh`) && s.includes(`${mah.mahToWh(20000)}Wh`) && s.includes("2027年1月1日の搭乗分から"));
  assert.ok(m.faq[0].a.includes(`${mah.mahToWh(30000)}Wh`));
  assert.ok(html.indexOf("2027年1月1日の搭乗分から、JAL・ANA") < html.indexOf("機内持ち込みの区分"));
});
