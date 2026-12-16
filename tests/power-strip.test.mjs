import test from "node:test";
import assert from "node:assert/strict";
import { PRESETS, AMPS, VOLTS, totalWatts, capacityW, judge } from "../src/tools/power-strip/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定格：100V、15A=1500W、12A=1200W、10A=1000W、7A=700W。表示 W があればそちら優先", () => {
  assert.equal(VOLTS, 100);
  assert.deepEqual(AMPS, [15, 12, 10, 7]);
  assert.equal(capacityW({ amps: 15 }), 1500);
  assert.equal(capacityW({ amps: 12 }), 1200);
  assert.equal(capacityW({ amps: 10 }), 1000);
  assert.equal(capacityW({ amps: 7 }), 700);
  assert.equal(capacityW({ amps: 15, labelW: 1200 }), 1200);
  assert.equal(capacityW({ amps: 15, labelW: 0 }), 1500); // 0 は未入力扱い
  assert.equal(capacityW({ amps: 15, labelW: NaN }), 1500);
  assert.ok(Number.isNaN(capacityW({ amps: 0 })));
  assert.ok(Number.isNaN(capacityW({})));
  assert.ok(Number.isNaN(capacityW({ amps: -15 })));
});

test("手計算1（本文）：ドライヤー1200+こたつ500=1700W は 15A で 113% over（200W 超過）、ケトル1400W を足すと 3100W=207%。合計1500W ちょうどは caution", () => {
  const t = totalWatts([{ w: 1200, count: 1 }, { w: 300, count: 1 }]).total;
  assert.equal(t, 1500);
  const j = judge(t, 1500);
  assert.equal(j.ratio, 1);
  assert.equal(j.level, "caution");
  assert.equal(j.marginW, 0);
  const kotatsu = PRESETS.find((p) => p.name === "こたつ").w;
  assert.equal(kotatsu, 500); // NITE の目安（https://www.nite.go.jp/data/000083717.pdf 12ページ）
  const t1 = totalWatts([{ w: 1200 }, { w: kotatsu }]).total;
  assert.equal(t1, 1700);
  const j1 = judge(t1, 1500);
  assert.equal(j1.level, "over");
  assert.equal(Math.round(j1.ratio * 100), 113);
  assert.equal(j1.marginW, -200);
  const kettle = PRESETS.find((p) => p.name === "電気ケトル").w;
  assert.equal(kettle, 1400); // 同じ表の 1,200〜1,400W の上の値
  assert.equal(PRESETS.find((p) => p.name === "電子レンジ").w, 1500); // 同じ表の 30Lクラス
  const t2 = totalWatts([{ w: 1200 }, { w: kotatsu }, { w: kettle }]).total;
  assert.equal(t2, 3100);
  const j2 = judge(t2, 1500);
  assert.equal(j2.level, "over");
  assert.equal(Math.round(j2.ratio * 100), 207);
  assert.equal(j2.marginW, -1600);
});

test("判定の境界：79.99%=ok、80%（1200/1500）=caution、100%=caution、100.0007%=over", () => {
  assert.equal(judge(1199.99, 1500).level, "ok");
  assert.equal(judge(1200, 1500).level, "caution");
  assert.equal(judge(1500, 1500).level, "caution");
  assert.equal(judge(1500.01, 1500).level, "over");
  assert.equal(judge(560, 700).level, "caution"); // 7A の 80%
  assert.equal(judge(559, 700).level, "ok");
  assert.equal(judge(0, 1500).level, "ok");
});

test("台数：65W×3台+15W×2台=225W、台数 0 は 0W、台数空欄・未指定は 1台扱い、文字列も可", () => {
  assert.equal(totalWatts([{ w: 65, count: 3 }, { w: 15, count: 2 }]).total, 225);
  assert.equal(totalWatts([{ w: 1000, count: 0 }]).total, 0);
  assert.equal(totalWatts([{ w: 100, count: "" }]).total, 100);
  assert.equal(totalWatts([{ w: 100 }]).total, 100);
  assert.equal(totalWatts([{ w: 100, count: null }]).total, 100);
  assert.equal(totalWatts([{ w: "150", count: "2" }]).total, 300);
  assert.equal(totalWatts([{ w: 0.5, count: 3 }]).total, 1.5);
});

test("不正行：W 空欄・負・文字、台数 負・文字は invalid に数えて合計から除外。空配列は 0W", () => {
  const r = totalWatts([{ w: "" }, { w: -5 }, { w: "abc" }, { w: 100, count: -1 }, { w: 100, count: "x" }, { w: NaN }, { w: Infinity }, { w: 200 }]);
  assert.equal(r.total, 200);
  assert.equal(r.invalid, 7);
  assert.deepEqual(totalWatts([]), { total: 0, invalid: 0, big: 0 });
});

test("1000W 以上の機器の行数（big）：1000W=数える、999W=数えない、台数 0 の行は数えない", () => {
  assert.equal(totalWatts([{ w: 1000 }, { w: 999 }, { w: 1200, count: 0 }, { w: 1300, count: 2 }]).big, 2);
});

test("判定：合計・上限が不正なら none（上限 0・NaN・負、合計 負・NaN）", () => {
  for (const [t, c] of [[100, 0], [100, NaN], [100, -1], [-1, 1500], [NaN, 1500], [undefined, 1500]]) assert.equal(judge(t, c).level, "none", `${t},${c}`);
});

test("プリセット：全件 W>0、名前重複なし、単体で 15A 上限を超えない、代表値", () => {
  assert.equal(new Set(PRESETS.map((p) => p.name)).size, PRESETS.length);
  for (const p of PRESETS) assert.ok(p.w > 0 && p.w <= 1500, p.name);
  const w = Object.fromEntries(PRESETS.map((p) => [p.name, p.w]));
  assert.equal(w["ヘアドライヤー（強）"], 1200);
  assert.equal(w["スマホ充電器"], 15);
  assert.equal(w["ノートパソコン"], 65);
});

test("極端値：1e9W×1000台、1e-9W でも有限。上限 1e9 に 1e9W は 100%", () => {
  assert.equal(totalWatts([{ w: 1e9, count: 1e3 }]).total, 1e12);
  assert.equal(judge(1e9, 1e9).level, "caution");
  assert.ok(Number.isFinite(judge(1e-9, 1500).ratio));
});

test("浮動小数点：0.1W+0.2W を 0.3W に丸める", () => {
  assert.equal(totalWatts([{ w: 0.1 }, { w: 0.2 }]).total, 0.3);
});
