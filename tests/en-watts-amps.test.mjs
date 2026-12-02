import test from "node:test";
import assert from "node:assert/strict";
import { SYSTEMS, BREAKER_SIZES, CONTINUOUS_FRACTION, convert, breakerCheck } from "../src/en/tools/watts-amps/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("FAQ：1500W は 120V で 12.5A、240V で 6.25A（力率1）", () => {
  assert.equal(convert({ mode: "w2a", volts: 120, value: 1500, pf: 1 }).amps, 12.5);
  assert.equal(convert({ mode: "w2a", volts: 240, value: 1500, pf: 1 }).amps, 6.25);
});

test("本文の例：1000W・120V・力率0.8＝10.4167A、1250VA。12V で 120W＝10A", () => {
  const r = convert({ mode: "w2a", volts: 120, value: 1000, pf: 0.8 });
  close(r.amps, 10.416666667, 1e-8);
  assert.equal(r.va, 1250);
  assert.equal(convert({ mode: "w2a", volts: 12, value: 120, pf: 1 }).amps, 10);
});

test("15A×120V＝1800W、20A×120V＝2400W、80%＝12A(1440W)・16A(1920W)", () => {
  const a = breakerCheck({ loadAmps: 10, breakerAmps: 15, volts: 120 });
  assert.equal(a.ratedW, 1800);
  assert.equal(a.contA, 12);
  assert.equal(a.contW, 1440);
  const b = breakerCheck({ loadAmps: 10, breakerAmps: 20, volts: 120 });
  assert.equal(b.ratedW, 2400);
  assert.equal(b.contA, 16);
  assert.equal(b.contW, 1920);
  assert.equal(CONTINUOUS_FRACTION, 0.8);
  assert.deepEqual(BREAKER_SIZES, [15, 20, 30, 40, 50]);
});

test("判定の境界（15A）：12→ok、12.0001→caution、15→caution、15.01→over", () => {
  const lv = (a) => breakerCheck({ loadAmps: a, breakerAmps: 15, volts: 120 }).level;
  assert.equal(lv(12), "ok");
  assert.equal(lv(11.99), "ok");
  assert.equal(lv(12.0001), "caution");
  assert.equal(lv(15), "caution");
  assert.equal(lv(15.01), "over");
  assert.equal(lv(convert({ mode: "w2a", volts: 120, value: 1440, pf: 1 }).amps), "ok");
  assert.equal(lv(convert({ mode: "w2a", volts: 120, value: 1500, pf: 1 }).amps), "caution");
  assert.equal(lv(convert({ mode: "w2a", volts: 120, value: 1800.5, pf: 1 }).amps), "over");
});

test("比率：12.5A÷15A＝0.833333333、20A 回路で 16A＝0.8（ok）", () => {
  close(breakerCheck({ loadAmps: 12.5, breakerAmps: 15, volts: 120 }).ratio, 0.833333333, 1e-8);
  const c = breakerCheck({ loadAmps: 16, breakerAmps: 20, volts: 120 });
  assert.equal(c.ratio, 0.8);
  assert.equal(c.level, "ok");
});

test("不正入力：負荷0・ブレーカー0・電圧0・NaN・負・Infinity は ok:false", () => {
  const bads = [{ loadAmps: 0 }, { loadAmps: -1 }, { loadAmps: NaN }, { breakerAmps: 0 }, { breakerAmps: NaN }, { volts: 0 }, { volts: -120 }, { volts: NaN }, { loadAmps: Infinity }];
  for (const bad of bads) {
    assert.equal(breakerCheck({ loadAmps: 5, breakerAmps: 15, volts: 120, ...bad }).ok, false, JSON.stringify(bad));
  }
});

test("電圧プリセット：120/240 AC、12/24/48 DC", () => {
  assert.deepEqual(SYSTEMS.map((s) => [s.v, s.kind]), [[120, "ac"], [240, "ac"], [12, "dc"], [24, "dc"], [48, "dc"]]);
});

test("極端値・0・空欄・任意電圧：1e9W、0W と空欄はエラー、208V・10A＝2080W", () => {
  close(convert({ mode: "w2a", volts: 120, value: 1e9, pf: 1 }).amps, 1e9 / 120, 1e-3);
  assert.equal(convert({ mode: "w2a", volts: 120, value: 0, pf: 1 }).ok, false);
  assert.equal(convert({ mode: "a2w", volts: 120, value: "", pf: 1 }).ok, false);
  assert.equal(convert({ mode: "a2w", volts: 208, value: 10, pf: 1 }).watts, 2080);
});
