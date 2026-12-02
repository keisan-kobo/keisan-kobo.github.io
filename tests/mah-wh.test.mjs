import test from "node:test";
import assert from "node:assert/strict";
import { mahToWh, whToMah, flightCategory, CATEGORY_LABEL, QUICK_MAH, DEFAULT_VOLTAGE } from "../src/tools/mah-wh/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
// ui.js の表示（common.js の fmt と同じ丸め）
const fmt = (n, d = 2) => n.toLocaleString("ja-JP", { maximumFractionDigits: d, minimumFractionDigits: 0 });

test("既定電圧は 3.7V", () => {
  assert.equal(DEFAULT_VOLTAGE, 3.7);
});

test("手計算1：10000mAh×3.7V ÷1000 = 37Wh", () => {
  close(mahToWh(10000, 3.7), 37);
});

test("手計算2：20000mAh×3.7V = 74Wh、5000mAh = 18.5Wh", () => {
  close(mahToWh(20000, 3.7), 74);
  close(mahToWh(5000, 3.7), 18.5);
});

test("手計算3：27000mAh×3.7V = 99.9Wh → 100Wh以下", () => {
  const w = mahToWh(27000, 3.7);
  close(w, 99.9);
  assert.equal(flightCategory(w), "ok100");
});

test("手計算4：26800mAh×3.7V = 99.16Wh、40000mAh = 148Wh、50000mAh = 185Wh", () => {
  close(mahToWh(26800, 3.7), 99.16);
  assert.equal(flightCategory(mahToWh(26800, 3.7)), "ok100");
  close(mahToWh(40000, 3.7), 148);
  assert.equal(flightCategory(mahToWh(40000, 3.7)), "ok160");
  close(mahToWh(50000, 3.7), 185);
  assert.equal(flightCategory(mahToWh(50000, 3.7)), "over160");
});

test("電圧変更：10000mAh×3.85V = 38.5Wh、20000mAh×5V = 100Wh（ちょうど→以下）、32000mAh×5V = 160Wh", () => {
  close(mahToWh(10000, 3.85), 38.5);
  assert.equal(flightCategory(mahToWh(20000, 5)), "ok100");
  assert.equal(flightCategory(mahToWh(32000, 5)), "ok160");
  assert.equal(flightCategory(mahToWh(32001, 5)), "over160");
});

test("逆算：37Wh÷3.7V = 10000mAh、100Wh = 27027.03mAh、160Wh = 43243.24mAh", () => {
  close(whToMah(37, 3.7), 10000);
  close(whToMah(100, 3.7), 27027.027027, 1e-5);
  close(whToMah(160, 3.7), 43243.243243, 1e-5);
  close(whToMah(38.5, 3.85), 10000);
});

test("往復：mAh→Wh→mAh で元に戻る", () => {
  for (const [m, v] of [[10000, 3.7], [12345, 3.85], [5000, 3.6]]) close(whToMah(mahToWh(m, v), v), m, 1e-6);
});

test("区分の境界：100・160 ちょうどは『以下』側", () => {
  assert.equal(flightCategory(0), "ok100");
  assert.equal(flightCategory(99.999), "ok100");
  assert.equal(flightCategory(100), "ok100");
  assert.equal(flightCategory(100.0001), "ok160");
  assert.equal(flightCategory(160), "ok160");
  assert.equal(flightCategory(160.0001), "over160");
  assert.equal(flightCategory(1e6), "over160");
});

test("整数 mAh・小数2桁以内の V で Wh が 100/160 ちょうどになる組み合わせが浮動小数点で誤判定されない", () => {
  let n = 0;
  for (let vc = 300; vc <= 500; vc++) {
    const V = vc / 100;
    for (const [T, cat] of [[100, "ok100"], [160, "ok160"]]) {
      const mah = (T * 1000 * 100) / vc;
      if (Number.isInteger(mah)) {
        n++;
        assert.equal(flightCategory(mahToWh(mah, V)), cat, `${mah}mAh × ${V}V`);
      }
    }
  }
  assert.ok(n > 10);
});

test("区分は表示の丸めと関係なく Wh の実値で決まる（43243mAh=159.9991Wh は 160以下、43244mAh=160.0028Wh は 160超）", () => {
  assert.equal(flightCategory(mahToWh(43243, 3.7)), "ok160");
  assert.equal(flightCategory(mahToWh(43244, 3.7)), "over160");
  assert.equal(flightCategory(mahToWh(27027, 3.7)), "ok100");
  assert.equal(flightCategory(mahToWh(27028, 3.7)), "ok160");
});

test("空欄・NaN・負・0 の扱い", () => {
  assert.ok(Number.isNaN(mahToWh(NaN, 3.7)), "mAh 空欄");
  assert.ok(Number.isNaN(mahToWh(-1, 3.7)), "mAh 負");
  assert.ok(Number.isNaN(mahToWh(1000, NaN)), "電圧 空欄");
  assert.ok(Number.isNaN(mahToWh(1000, 0)), "電圧 0");
  assert.ok(Number.isNaN(mahToWh(1000, -3.7)), "電圧 負");
  assert.equal(mahToWh(0, 3.7), 0, "容量0は0Wh");
  assert.ok(Number.isNaN(whToMah(NaN, 3.7)));
  assert.ok(Number.isNaN(whToMah(-5, 3.7)));
  assert.ok(Number.isNaN(whToMah(100, 0)));
  assert.ok(Number.isNaN(whToMah(100, NaN)));
  assert.equal(whToMah(0, 3.7), 0);
  assert.equal(flightCategory(NaN), "");
  assert.equal(flightCategory(-1), "");
  assert.equal(flightCategory(Infinity), "");
});

test("CATEGORY_LABEL は全区分にある", () => {
  for (const k of ["ok100", "ok160", "over160"]) assert.ok(CATEGORY_LABEL[k]);
});

test("早見表：全件が有限で、27000mAh は 100Wh以下、50000mAh は 160Wh超", () => {
  for (const m of QUICK_MAH) assert.ok(Number.isFinite(mahToWh(m, 3.7)));
  assert.equal(flightCategory(mahToWh(27000, 3.7)), "ok100");
  assert.equal(flightCategory(mahToWh(50000, 3.7)), "over160");
});

// ui.js は fmt(wh, 2) で Wh を表示する。判定との食い違いを検出する（現状は食い違う → ui.js 修正まで todo）
test("表示の Wh と区分が食い違わない（100.0036Wh が『100』と表示され『100Wh超』になる等）", { todo: "ui.js 37行：境界付近は桁数を増やすか注記を出す（verify 指摘 A）" }, () => {
  for (const mah of [27028, 43244]) {
    const w = mahToWh(mah, 3.7);
    const shown = Number(fmt(w, 2).replace(/,/g, ""));
    const cat = flightCategory(w);
    // 表示値だけを見た人が同じ区分を選べること
    assert.equal(flightCategory(shown), cat, `${mah}mAh: 表示 ${fmt(w, 2)}Wh なのに区分 ${cat}`);
  }
});
