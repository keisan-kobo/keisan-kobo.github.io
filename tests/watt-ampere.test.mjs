import test from "node:test";
import assert from "node:assert/strict";
import { convert, normalizePf, displayDigits } from "../src/tools/watt-ampere/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("W→A：1500W・100V・力率1 = 15A、VA 1500、kW 1.5。200V なら 7.5A", () => {
  const r = convert({ mode: "w2a", volts: 100, value: 1500, pf: 1 });
  assert.equal(r.ok, true);
  assert.equal(r.amps, 15);
  assert.equal(r.watts, 1500);
  assert.equal(r.va, 1500);
  assert.equal(r.kw, 1.5);
  assert.equal(r.kva, 1.5);
  assert.equal(convert({ mode: "w2a", volts: 200, value: 1500, pf: 1 }).amps, 7.5);
});

test("力率0.8：1000W・100V → 12.5A、1250VA、1.25kVA", () => {
  const r = convert({ mode: "w2a", volts: 100, value: 1000, pf: 0.8 });
  assert.equal(r.amps, 12.5);
  assert.equal(r.va, 1250);
  assert.equal(r.kw, 1);
  assert.equal(r.kva, 1.25);
});

test("A→W：15A・100V＝1500W、7.5A・200V・力率0.9＝1350W（VA 1500）、12V 10A＝120W", () => {
  assert.equal(convert({ mode: "a2w", volts: 100, value: 15, pf: 1 }).watts, 1500);
  const r = convert({ mode: "a2w", volts: 200, value: 7.5, pf: 0.9 });
  assert.equal(r.watts, 1350);
  assert.equal(r.va, 1500);
  assert.equal(convert({ mode: "a2w", volts: 12, value: 10 }).watts, 120);
});

test("力率の空欄・未指定・null は 1。0・負・1超・文字は pf エラー。1 と 0.001 は可", () => {
  assert.equal(normalizePf(""), 1);
  assert.equal(normalizePf(undefined), 1);
  assert.equal(normalizePf(null), 1);
  assert.equal(convert({ mode: "w2a", volts: 100, value: 100, pf: "" }).amps, 1);
  for (const pf of [0, -0.5, 1.01, NaN, "abc", Infinity]) {
    assert.equal(convert({ mode: "w2a", volts: 100, value: 100, pf }).error, "pf", String(pf));
  }
  assert.equal(convert({ mode: "w2a", volts: 100, value: 100, pf: 1 }).ok, true);
  assert.equal(convert({ mode: "w2a", volts: 100, value: 100, pf: 0.001 }).amps, 1000);
});

test("0・空欄・負・NaN・Infinity は value エラー。電圧 0・負は volts、mode 不正は mode", () => {
  for (const v of [0, "", null, undefined, -1, NaN, Infinity, "x"]) {
    assert.equal(convert({ mode: "w2a", volts: 100, value: v, pf: 1 }).error, "value", String(v));
  }
  for (const v of [0, -100, NaN, "", Infinity]) {
    assert.equal(convert({ mode: "w2a", volts: v, value: 100, pf: 1 }).error, "volts", String(v));
  }
  assert.equal(convert({ mode: "x", volts: 100, value: 1 }).error, "mode");
});

test("極端値：1e9W・100V＝1e7A、0.001W・100V＝1e-5A、文字列の数値も可", () => {
  assert.equal(convert({ mode: "w2a", volts: 100, value: 1e9, pf: 1 }).amps, 1e7);
  close(convert({ mode: "w2a", volts: 100, value: 0.001, pf: 1 }).amps, 1e-5, 1e-12);
  assert.equal(convert({ mode: "w2a", volts: "100", value: "1500", pf: "1" }).amps, 15);
});

test("W→A→W の往復で元に戻る", () => {
  const a = convert({ mode: "w2a", volts: 100, value: 1234.5, pf: 0.85 }).amps;
  close(convert({ mode: "a2w", volts: 100, value: a, pf: 0.85 }).watts, 1234.5, 1e-6);
});

test("displayDigits の境界：100→0、99.99→1、10→1、9.99→2、1→2、0.5→3", () => {
  assert.equal(displayDigits(100), 0);
  assert.equal(displayDigits(99.99), 1);
  assert.equal(displayDigits(10), 1);
  assert.equal(displayDigits(9.99), 2);
  assert.equal(displayDigits(1), 2);
  assert.equal(displayDigits(0.5), 3);
});
