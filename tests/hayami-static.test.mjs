// 静的に書いた早見表と「先に答え」の文が、calc.js の計算と一致するかを見張る（2026-12-21、実験 E15）
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as ppc from "../src/tools/portable-power-capacity/calc.js";
import * as denki from "../src/tools/denkidai/calc.js";
import * as solar from "../src/tools/solar-charge-time/calc.js";
import * as mah from "../src/tools/mah-wh/calc.js";
import { estimateTedori } from "../src/tools/tedori-nenshu/calc.js";
import { convert } from "../src/tools/jikyu-nenshu/calc.js";
import { retirementTax } from "../src/tools/taishokukin-zei/calc.js";
import { simulate } from "../src/tools/loan-hensai/calc.js";
import * as aircon from "../src/tools/aircon-tatami/calc.js";
import * as kashitsu from "../src/tools/kashitsuki-tatami/calc.js";
import * as ofuro from "../src/tools/ofuro-kosuto/calc.js";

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
    assert.deepEqual(rows[i].slice(1), ppc.QUICK_CAPS.map((c) => ppc.hoursText(ppc.runtimeHours(c, ppc.quickW(q), 0.8)).replace("約", "")));
  });
  // 手計算：1,000×0.8÷(300,000÷8,760)＝23.36、800÷32＝25、800÷55＝14.5、800÷1,500＝32分
  assert.deepEqual([rows[0][2], rows[1][2], rows[2][2], rows[6][2]], ["23.4時間", "25.0時間", "14.5時間", "32分"]);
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
  assert.deepEqual(trs(tbody(html, "hayami-table")).map((r) => r.slice(1)), P.map(([w, n]) => H.map((h) => `${jp(Math.round(day(w, n, h)))}Wh`)));
  assert.deepEqual(trs(tbody(html, "days-table")).map((r) => r.slice(1)), P.map(([w, n]) => H.map((h) => `${r1(solar.chargeDays(1024, day(w, n, h)))}日`)));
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

// 「40.6万円」のような書き方（四捨五入）
const man = (n, d = 1) => `${(Math.round(n / 10 ** (4 - d)) / 10 ** d).toLocaleString("ja-JP", { minimumFractionDigits: d, maximumFractionDigits: d })}万円`;

test("tedori-nenshu：年収別の手取り（30歳・東京都・扶養なし・賞与なし）。初めの値と同じ条件", () => {
  const html = body("tedori-nenshu");
  const T = (a) => estimateTedori({ revenue: a * 10000, age: 30, pref: "東京都" });
  const rows = trs(tbody(html, "hayami-table"));
  assert.deepEqual(rows, [200, 300, 400, 500, 600, 700, 800, 900, 1000].map((a) => [`${jp(a)}万円`, `約${man(T(a).takeHome)}`, `約${man(T(a).monthly)}`, `${(T(a).ratio * 100).toFixed(1)}%`]));
  assert.ok(html.includes("30歳、東京都（協会けんぽ）、扶養なし、賞与なし") && html.includes("2026年度（令和8年度）の料率"));
  assert.ok(meta("tedori-nenshu").lead.includes(`年収500万円の手取りは約${Math.round(T(500).takeHome / 10000)}万円（月あたり約${man(T(500).monthly)}）、年収300万円なら約${Math.round(T(300).takeHome / 10000)}万円`));
});

test("jikyu-nenshu：時給別の月収・年収（月20日、1日8時間と5時間）", () => {
  const J = (h, d) => convert({ from: "hourly", amount: h, hoursPerDay: d, daysPerMonth: 20 });
  for (const [id, d] of [["hayami-8h", 8], ["hayami-5h", 5]]) assert.deepEqual(trs(tbody(body("jikyu-nenshu"), id)), [1000, 1100, 1200, 1300, 1400, 1500, 1800, 2000].map((h) => [`${jp(h)}円`, man(J(h, d).monthly), man(J(h, d).annual)]));
  assert.equal(J(1200, 8).monthly, 192000); // 1,200×8×20
  assert.ok(meta("jikyu-nenshu").lead.includes(`月収は${man(J(1200, 8).monthly)}、年収は${man(J(1200, 8).annual)}`));
});

test("taishokukin-zei：退職金×勤続年数の税金と手取り", () => {
  const html = body("taishokukin-zei");
  const K = (a, y) => retirementTax({ payment: a * 10000, years: y });
  const P = [500, 1000, 1500, 2000, 2500, 3000];
  const Y = [10, 20, 30, 38];
  assert.deepEqual(trs(tbody(html, "hayami-zei")), P.map((a) => [`${jp(a)}万円`, ...Y.map((y) => (K(a, y).totalTax ? man(K(a, y).totalTax).replace("万円", "") : "0"))]));
  assert.deepEqual(trs(tbody(html, "hayami-net")), P.map((a) => [`${jp(a)}万円`, ...Y.map((y) => man(K(a, y).net, 0).replace("万円", ""))]));
  assert.ok(html.includes("単位は<strong>万円</strong>") && html.includes("手取り（万円）"));
  assert.equal(K(2000, 30).totalTax, 405702); // 本文の計算例と同じ
  assert.ok(meta("taishokukin-zei").lead.includes(`約${man(405702)}、手取りは約${jp(Math.round(K(2000, 30).net / 10000))}万円`));
  assert.equal(K(2000, 38).totalTax, 0);
});

test("loan-hensai：借入額×年数の毎月の返済額（金利は例）", () => {
  const html = body("loan-hensai");
  const L = (a, r, y) => simulate({ principal: a * 10000, rate: r, term: y, unit: "year", method: "equal" });
  const want = (A, r, Y) => A.map((a) => [`${jp(a)}万円`, ...Y.map((y) => `${jp(L(a, r, y).first)}円`)]);
  assert.deepEqual(trs(tbody(html, "hayami-3")), want([100, 200, 300, 500, 1000], 3, [3, 5, 10]));
  assert.deepEqual(trs(tbody(html, "hayami-15")), want([2000, 3000, 4000, 5000], 1.5, [20, 30, 35]));
  assert.ok(html.includes("金利は計算のための例"));
  const lead = meta("loan-hensai").lead;
  assert.ok(lead.includes(`毎月の返済は${jp(L(300, 3, 5).first)}円、利息の合計は約${man(L(300, 3, 5).totalInterest)}`) && lead.includes(`年利1.5%・35年なら毎月${jp(L(3000, 1.5, 35).first)}円`));
});

test("aircon-tatami：能力の表（冷房の目安）と冒頭の答え", () => {
  const html = body("aircon-tatami");
  assert.deepEqual(trs(tbody(html, "table-rows")), aircon.CAPACITY_TABLE.map((r) => [`${r.tatami}畳`, r.kw.toFixed(1), `${r.wood}畳`]));
  assert.ok(html.includes("<strong>冷房のとき</strong>の目安"));
  const kw = (value, structure) => `${aircon.recommend({ value, unit: "tatami", structure }).min.kw.toFixed(1)}kW`;
  for (const n of [8, 14]) assert.ok(meta("aircon-tatami").lead.includes(`${n}畳なら木造で${kw(n, "wood")}・鉄筋で${kw(n, "rc")}`));
  const a = meta("aircon-tatami").faq[1].a;
  for (const n of [8, 10]) assert.ok(a.includes(`${n}畳は木造で ${kw(n, "wood").replace("kW", " kW")}・鉄筋で ${kw(n, "rc").replace("kW", " kW")}`) || a.includes(`${n}畳は木造で ${kw(n, "wood")}・鉄筋で ${kw(n, "rc")}`));
});

test("kashitsuki-tatami：加湿能力の表と冒頭の答え", () => {
  assert.deepEqual(trs(tbody(body("kashitsuki-tatami"), "table-rows")), kashitsu.TABLE.map((r) => [jp(r.ml), r.wood.m2, r.wood.tatami, r.prefab.m2, r.prefab.tatami].map(String)));
  const { lead } = meta("kashitsuki-tatami");
  const r = kashitsu.areaFromMl(500).lower;
  assert.ok(lead.includes(`和室で${r.wood.tatami}畳、プレハブ住宅の洋室で${r.prefab.tatami}畳`));
  const need = (t) => jp(kashitsu.mlFromRoom(8, "tatami", t).row.ml);
  assert.ok(lead.includes(`木造の和室で${need("wood")}mL/h、プレハブの洋室で${need("prefab")}mL/h`));
});

test("ofuro-kosuto：1回と1か月の費用の表と冒頭の答え（初めの単価）", () => {
  const html = body("ofuro-kosuto");
  const D = ofuro.DEFAULTS;
  const O = (s, v) => ofuro.bathCost({ source: s, volumeL: v, waterTemp: 10, hotTemp: 40, eff: D.eff[s], cop: D.cop, gasPrice: D.gasPrice, gasHeat: D.gasHeat, elecPrice: D.elecPrice, waterPrice: D.waterPrice, times: 30 });
  const y = (n) => `${jp(ofuro.roundTo(n, 0))}円`;
  for (const [id, k] of [["hayami-1", 1], ["hayami-30", 30]]) assert.deepEqual(trs(tbody(html, id)), [150, 180, 200, 250].map((v) => [`${v}L`, ...["citygas", "denki", "ecocute"].map((s) => y(O(s, v).total * k))]));
  const c = O("citygas", 200);
  assert.ok(meta("ofuro-kosuto").lead.includes(`約${y(c.total)}（ガス代 約${y(c.energyBath)}＋水道代 約${y(c.waterBath)}）、1か月30回で約${y(c.total * 30)}`));
  for (const x of [`${D.gasPrice}円/m³`, `${D.elecPrice}円/kWh`, `${D.waterPrice}円/m³`]) assert.ok(html.includes(x)); // 単価を変えたら表も作り直す
});
