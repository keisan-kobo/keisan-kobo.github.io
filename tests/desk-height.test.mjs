import test from "node:test";
import assert from "node:assert/strict";
import {
  SITTING_RATIO, LEG_RATIO, WRITING_CUT_CM, MHLW, OFFICE_DESK_CM, PURPOSES,
  validHeight, sittingHeight, lowerLegHeight, sashaku, deskPlan, standingDeskTop, monitorTopMax,
} from "../src/tools/desk-height/calc.js";

const close = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const nan = (x, msg) => assert.ok(Number.isNaN(x), msg || `NaN のはずが ${x}`);

test("定数：JOIFA・厚労省の値と一致（0.53、1/4、2〜3cm、37〜43、65〜70、60〜72、72cm）", () => {
  assert.equal(SITTING_RATIO, 0.53);
  assert.equal(LEG_RATIO, 0.25);
  assert.deepEqual(WRITING_CUT_CM, [2, 3]);
  assert.deepEqual(MHLW.seat, { min: 37, max: 43 });
  assert.deepEqual(MHLW.deskFixed, { min: 65, max: 70 });
  assert.deepEqual(MHLW.deskAdjustable, { min: 60, max: 72 });
  assert.equal(MHLW.viewDistanceMin, 40);
  assert.equal(OFFICE_DESK_CM, 72);
});

test("SITTING_RATIO 0.53 は JOIFA 2009年平均（男 907/1711、女 842/1579）の比と 0.005 以内", () => {
  close(907 / 1711, 0.5301, 1e-3);
  close(842 / 1579, 0.5333, 1e-3);
  assert.ok(Math.abs(907 / 1711 - SITTING_RATIO) < 0.005);
  assert.ok(Math.abs(842 / 1579 - SITTING_RATIO) < 0.005);
  // 下腿高 1/4：JOIFA の表（男 428/1711、女 395/1579）
  close(428 / 1711, 0.25, 2e-3);
  close(395 / 1579, 0.25, 2e-3);
});

test("手計算1：身長170cm・読書/長時間 → 下腿高42.5、座高90.1、差尺30.0333、机72.5333", () => {
  const r = deskPlan({ height: 170 });
  assert.equal(r.valid, true);
  assert.equal(r.lowerLeg, 42.5);
  assert.equal(r.sitting, 90.1);
  assert.equal(r.seat, 42.5);
  close(r.diffMin, 30.033333);
  close(r.diffMax, 30.033333);
  close(r.deskMin, 72.533333);
  close(r.deskMax, 72.533333);
  assert.equal(r.sittingEstimated, true);
  assert.equal(r.lowerLegEstimated, true);
  assert.equal(r.seatInMhlwRange, true);
  assert.equal(r.desk, null);
});

test("手計算2：身長160cm → 座面40、座高84.8、差尺28.2667、机68.2667、座面は厚労省の範囲内", () => {
  const r = deskPlan({ height: 160 });
  assert.equal(r.seat, 40);
  assert.equal(r.sitting, 84.8);
  close(r.diffMin, 28.266667);
  close(r.deskMax, 68.266667);
  assert.equal(r.seatInMhlwRange, true);
});

test("手計算3：身長180cm → 座面45、座高95.4、差尺31.8、机76.8、座面は厚労省の範囲（37〜43）の外", () => {
  const r = deskPlan({ height: 180 });
  assert.equal(r.seat, 45);
  assert.equal(r.sitting, 95.4);
  close(r.diffMin, 31.8);
  close(r.deskMin, 76.8);
  assert.equal(r.seatInMhlwRange, false);
});

test("手計算4：筆記中心（差尺から 2〜3cm 引く）170cm → 差尺 27.0333〜28.0333、机 69.5333〜70.5333", () => {
  const r = deskPlan({ height: 170, purpose: "writing" });
  close(r.diffMin, 27.033333);
  close(r.diffMax, 28.033333);
  close(r.deskMin, 69.533333);
  close(r.deskMax, 70.533333);
  // JOIFA の例：座高/3 − 20〜30mm
  const s = sashaku(90, "writing");
  close(s.min, 27);
  close(s.max, 28);
  const l = sashaku(90, "long");
  assert.deepEqual(l, { min: 30, max: 30 });
});

test("手計算5：実測値を入れる（座高92・下腿高44）→ 差尺30.6667、机74.6667。推定フラグは false", () => {
  const r = deskPlan({ height: 170, sitting: 92, lowerLeg: 44 });
  assert.equal(r.sitting, 92);
  assert.equal(r.lowerLeg, 44);
  close(r.diffMin, 30.666667);
  close(r.deskMin, 74.666667);
  assert.equal(r.sittingEstimated, false);
  assert.equal(r.lowerLegEstimated, false);
  // 片方だけ実測
  const r2 = deskPlan({ height: 170, lowerLeg: 44 });
  assert.equal(r2.lowerLegEstimated, false);
  assert.equal(r2.sittingEstimated, true);
});

test("手計算6：靴底2cm → 座面 44.5、机 74.5333（差尺は変わらない）。靴底 空/0 は同じ、10cm は可、10.1・負は不正", () => {
  const r = deskPlan({ height: 170, shoe: 2 });
  assert.equal(r.seat, 44.5);
  close(r.deskMin, 74.533333);
  close(r.diffMin, 30.033333);
  assert.equal(deskPlan({ height: 170, shoe: "" }).seat, 42.5);
  assert.equal(deskPlan({ height: 170, shoe: 0 }).seat, 42.5);
  assert.equal(deskPlan({ height: 170, shoe: 10 }).valid, true);
  assert.equal(deskPlan({ height: 170, shoe: 10.1 }).valid, false);
  assert.equal(deskPlan({ height: 170, shoe: -1 }).valid, false);
});

test("手持ちの机：170cm・机80cm → 必要座面49.9667、フットレスト7.4667。机72cm → 約42.0でフットレスト0", () => {
  const hi = deskPlan({ height: 170, deskHeight: 80 }).desk;
  close(hi.seatNeeded, 49.966667);
  close(hi.footrest, 7.466667);
  assert.equal(hi.tooLow, false);
  const mid = deskPlan({ height: 170, deskHeight: 72 }).desk;
  close(mid.seatNeeded, 41.966667);
  assert.equal(mid.footrest, 0);
  assert.equal(mid.tooLow, false); // 差 0.53cm は誤差の範囲
});

test("手持ちの机が低い：170cm・机60cm → 必要座面29.9667、tooLow、フットレスト0。境界：座面−1cm ちょうど付近", () => {
  const lo = deskPlan({ height: 170, deskHeight: 60 }).desk;
  close(lo.seatNeeded, 29.966667);
  assert.equal(lo.tooLow, true);
  assert.equal(lo.footrest, 0);
  // seatNeeded = 41.5 となる机 = 41.5 + 30.0333 = 71.5333 → 41.5 < 41.5 ではない → tooLow false
  assert.equal(deskPlan({ height: 170, deskHeight: 71.6 }).desk.tooLow, false);
  assert.equal(deskPlan({ height: 170, deskHeight: 71.4 }).desk.tooLow, true);
  // 筆記中心は差尺の中央（27.5333）を使う
  const w = deskPlan({ height: 170, purpose: "writing", deskHeight: 72 }).desk;
  close(w.seatNeeded, 44.466667);
  close(w.footrest, 1.966667);
});

test("机の高さ：空欄・null・未指定は『机なし』、40〜130 の外（0・負・39.9・130.1・Infinity）は全体が不正", () => {
  assert.equal(deskPlan({ height: 170, deskHeight: "" }).desk, null);
  assert.equal(deskPlan({ height: 170, deskHeight: null }).desk, null);
  assert.equal(deskPlan({ height: 170, deskHeight: undefined }).desk, null);
  assert.equal(deskPlan({ height: 170, deskHeight: NaN }).desk, null);
  assert.equal(deskPlan({ height: 170, deskHeight: 40 }).valid, true);
  assert.equal(deskPlan({ height: 170, deskHeight: 130 }).valid, true);
  for (const d of [0, -72, 39.9, 130.1, Infinity]) assert.equal(deskPlan({ height: 170, deskHeight: d }).valid, false, String(d));
});

test("身長の範囲：100〜230 は有効、99.9・230.1・0・負・空・NaN・文字・Infinity は無効", () => {
  for (const h of [100, 230, 170, "170", 100.0001]) assert.equal(validHeight(h), true, String(h));
  for (const h of [99.9, 230.1, 0, -170, "", null, undefined, NaN, "abc", Infinity]) assert.equal(validHeight(h), false, String(h));
  assert.equal(deskPlan({ height: 100 }).valid, true);
  assert.equal(deskPlan({ height: 230 }).valid, true);
  assert.equal(deskPlan({ height: 99.9 }).valid, false);
  assert.equal(deskPlan({ height: "" }).valid, false);
  assert.equal(deskPlan({ height: 0 }).valid, false);
  assert.equal(deskPlan({ height: -170 }).valid, false);
  assert.equal(deskPlan({}).valid, false);
});

test("座高の実測：身長の 40〜70% の外は NaN、空は推定、0・負も NaN", () => {
  assert.equal(sittingHeight(170, "").estimated, true);
  assert.equal(sittingHeight(170, "").value, 90.1);
  assert.equal(sittingHeight(170, 90).value, 90);
  assert.equal(sittingHeight(170, 90).estimated, false);
  nan(sittingHeight(170, 67).value);
  nan(sittingHeight(170, 120).value);
  nan(sittingHeight(170, 0).value);
  nan(sittingHeight(170, -90).value);
  nan(sittingHeight(0, 90).value);
  nan(sittingHeight("", "").value);
  assert.equal(deskPlan({ height: 170, sitting: 0 }).valid, false);
  assert.equal(deskPlan({ height: 170, sitting: 200 }).valid, false);
});

test("下腿高の実測：身長の 15〜35% の外は NaN、空は推定", () => {
  assert.equal(lowerLegHeight(170, "").value, 42.5);
  assert.equal(lowerLegHeight(170, 40).value, 40);
  nan(lowerLegHeight(170, 25).value);
  nan(lowerLegHeight(170, 60).value);
  nan(lowerLegHeight(170, 0).value);
  nan(lowerLegHeight(170, -42).value);
  nan(lowerLegHeight(NaN, 42).value);
  assert.equal(deskPlan({ height: 170, lowerLeg: 0 }).valid, false);
});

test("座面が厚労省の 37〜43cm に入る境界：身長148→37、172→43 は範囲内、147.6→36.9・172.4→43.1 は範囲外", () => {
  assert.equal(deskPlan({ height: 148 }).seat, 37);
  assert.equal(deskPlan({ height: 148 }).seatInMhlwRange, true);
  assert.equal(deskPlan({ height: 172 }).seat, 43);
  assert.equal(deskPlan({ height: 172 }).seatInMhlwRange, true);
  assert.equal(deskPlan({ height: 147.6 }).seatInMhlwRange, false);
  assert.equal(deskPlan({ height: 172.4 }).seatInMhlwRange, false);
  // 靴底で範囲を超える
  assert.equal(deskPlan({ height: 172, shoe: 1 }).seatInMhlwRange, false);
});

test("差尺：座高0・負・NaN・未知の作業種は NaN／deskPlan は不正", () => {
  nan(sashaku(0, "long").min);
  nan(sashaku(-90, "long").min);
  nan(sashaku(NaN, "long").min);
  nan(sashaku(90, "unknown").min);
  assert.equal(deskPlan({ height: 170, purpose: "unknown" }).valid, false);
  assert.equal(deskPlan({ height: 170, purpose: "" }).valid, true); // 空は既定（long）
  assert.ok(PURPOSES.long && PURPOSES.writing);
});

test("立って使う天板：肘の高さ 105 → 105、境界 60・150 は有効、59.9・150.1・0・負・空・NaN は NaN", () => {
  assert.equal(standingDeskTop(105), 105);
  assert.equal(standingDeskTop("105.5"), 105.5);
  assert.equal(standingDeskTop(60), 60);
  assert.equal(standingDeskTop(150), 150);
  for (const e of [59.9, 150.1, 0, -105, "", null, undefined, NaN, "abc"]) nan(standingDeskTop(e), String(e));
});

test("モニター上端の上限：目の高さ 118 → 118、境界 80・150 は有効、79.9・150.1・0・負・空は NaN", () => {
  assert.equal(monitorTopMax(118), 118);
  assert.equal(monitorTopMax(80), 80);
  assert.equal(monitorTopMax(150), 150);
  for (const e of [79.9, 150.1, 0, -118, "", null, undefined, NaN]) nan(monitorTopMax(e), String(e));
});

test("JOIFA の 2009年平均身長（男1711・女1579）での出力：JOIFA の表（男718・女675）との差は 2cm 以内", () => {
  // JOIFA は差尺に JIS 改正時の固定値（男290・女280mm）を使うため、座高/3 を使うこのツールとは 1〜2cm の差が出る
  const m = deskPlan({ height: 171.1 });
  const f = deskPlan({ height: 157.9 });
  close(m.lowerLeg, 42.775);
  close(f.lowerLeg, 39.475);
  assert.ok(Math.abs(m.deskMin - 71.8) < 2, `男 ${m.deskMin}`); // 約 73.0
  assert.ok(Math.abs(f.deskMin - 67.5) < 2, `女 ${f.deskMin}`); // 約 67.9
});
