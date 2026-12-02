import test from "node:test";
import assert from "node:assert/strict";
import { WEATHER, ORIENTATION, DEFAULT_LOSS, combinedCoef, chargeAmountWh, solarPower, chargeHours, dailyEnergyWh, chargeDays } from "../src/tools/solar-charge-time/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：損失0.8、晴天1・くもり0.2、向き 1・0.7", () => {
  assert.equal(DEFAULT_LOSS, 0.8);
  assert.deepEqual(WEATHER.map((w) => w.factor), [1, 0.2]);
  assert.deepEqual(ORIENTATION.map((o) => o.factor), [1, 0.7]);
});

test("手計算1（本文の例）：200W×1枚×0.8＝160W、1,000Wh÷160＝6.25h", () => {
  const coef = combinedCoef(0.8, 1, 1);
  close(coef, 0.8);
  const sp = solarPower(200, 1, coef, "");
  assert.equal(sp.ok, true);
  close(sp.panelW, 160);
  close(sp.usedW, 160);
  assert.equal(sp.limited, false);
  const wh = chargeAmountWh(1000, 0, 100);
  close(wh, 1000);
  close(chargeHours(wh, sp.usedW), 6.25);
});

test("手計算2（本文の例）：入力上限100Wなら電源に入るのは100W、10h、超過60W", () => {
  const sp = solarPower(200, 1, 0.8, 100);
  close(sp.panelW, 160);
  close(sp.usedW, 100);
  close(sp.wastedW, 60);
  assert.equal(sp.limited, true);
  close(chargeHours(1000, sp.usedW), 10);
  // 上限と出力がちょうど同じなら limited=false
  assert.equal(solarPower(200, 1, 0.8, 160).limited, false);
  // 上限が大きければ上限なしと同じ
  close(solarPower(200, 1, 0.8, 500).usedW, 160);
});

test("手計算3：係数の掛け合わせ 0.8×0.2×0.7＝0.112。200W→22.4W", () => {
  const coef = combinedCoef(0.8, 0.2, 0.7);
  close(coef, 0.112);
  close(solarPower(200, 1, coef, "").panelW, 22.4);
  close(combinedCoef(0.8, 0.2, 1), 0.16);
  close(combinedCoef(0.8, 1, 0.7), 0.56);
  close(combinedCoef(1, 1, 1), 1);
});

test("手計算4：複数枚。200W×2枚×0.8＝320W、上限200W → 200W。100W×3枚×0.8＝240W", () => {
  close(solarPower(200, 2, 0.8, "").panelW, 320);
  close(solarPower(200, 2, 0.8, 200).usedW, 200);
  close(solarPower(100, 3, 0.8, "").panelW, 240);
  // 上限が効いているとき、枚数を増やしても時間は同じ
  close(chargeHours(1000, solarPower(200, 2, 0.8, 100).usedW), chargeHours(1000, solarPower(200, 5, 0.8, 100).usedW));
});

test("手計算5：充電量。0→100%で1000、20→80%で600、100→100%で0、目標が現在以下は0", () => {
  close(chargeAmountWh(1000, 0, 100), 1000);
  close(chargeAmountWh(1000, 20, 80), 600);
  close(chargeAmountWh(1000, 100, 100), 0);
  close(chargeAmountWh(1000, 80, 20), 0);
  close(chargeAmountWh(512, 10, 90), 409.6);
  assert.equal(chargeHours(0, 160), 0);
});

test("手計算6：1日の発電量＝usedW×h。160W×3.4h＝544Wh、100W上限なら340Wh、日数 1000÷544＝1.838", () => {
  close(dailyEnergyWh(160, 3.4), 544);
  close(dailyEnergyWh(100, 3.4), 340);
  close(dailyEnergyWh(160, 5), 800);
  close(dailyEnergyWh(160, 5.5), 880);
  close(chargeDays(1000, 544), 1.8382353, 1e-6);
  assert.equal(chargeDays(0, 544), 0);
});

test("3.4h の逆算：年1,000kWh/kW÷365＝2.74kWh/日 ≈ 2.7、÷0.8 ≈ 3.4h。200W×0.8×3.4h≈ 2.74×200 に近い", () => {
  close(1000 / 365, 2.7397, 1e-3);
  close(2.7 / 0.8, 3.375);
  assert.equal(Math.round((2.7 / 0.8) * 10) / 10, 3.4);
  const d = dailyEnergyWh(solarPower(200, 1, 0.8, "").usedW, 3.4); // 544Wh
  assert.ok(Math.abs(d - 200 * 2.74) / (200 * 2.74) < 0.01); // 548Wh と 1%以内
});

test("【指摘】年平均PSH(3.4h)に天気係数を掛けると二重に減る：くもり選択で 109Wh/日（晴れの 544Wh の 20%）", () => {
  const sunny = dailyEnergyWh(solarPower(200, 1, combinedCoef(0.8, 1, 1), "").usedW, 3.4);
  const cloudy = dailyEnergyWh(solarPower(200, 1, combinedCoef(0.8, 0.2, 1), "").usedW, 3.4);
  close(sunny, 544);
  close(cloudy, 108.8);
  // 現状の挙動の記録。年平均3.4hは雲の日を含むので、修正後は天気に依らず 544 が正
});
test("修正後：1日の発電量は天気係数を掛けない（loss・向きのみ）ので天気に依らず 544Wh/日、充電時間は天気込みのまま", () => {
  for (const w of WEATHER) {
    const daily = dailyEnergyWh(solarPower(200, 1, combinedCoef(0.8, 1), "").usedW, 3.4);
    close(daily, 544);
    // 充電時間（その瞬間の出力からの換算）は天気込み
    const hrs = chargeHours(1000, solarPower(200, 1, combinedCoef(0.8, w.factor, 1), "").usedW);
    close(hrs, 1000 / (160 * w.factor));
  }
});

test("空欄・0・負・不正：solarPower", () => {
  assert.equal(solarPower("", 1, 0.8, "").ok, false);
  assert.equal(solarPower(0, 1, 0.8, "").ok, false);
  assert.equal(solarPower(-100, 1, 0.8, "").ok, false);
  assert.equal(solarPower(NaN, 1, 0.8, "").ok, false);
  assert.equal(solarPower(200, 0, 0.8, "").ok, false);
  assert.equal(solarPower(200, -1, 0.8, "").ok, false);
  assert.equal(solarPower(200, 1, 0, "").ok, false);
  assert.equal(solarPower(200, 1, 1.2, "").ok, false);
  assert.equal(solarPower(200, 1, NaN, "").ok, false);
  assert.equal(solarPower(200, 1, 0.8, 0).ok, false);
  assert.equal(solarPower(200, 1, 0.8, -50).ok, false);
  // 枚数空欄・未指定は1、上限 NaN・空欄・未指定は上限なし
  close(solarPower(200, "", 0.8, "").panelW, 160);
  close(solarPower(200, undefined, 0.8, undefined).panelW, 160);
  close(solarPower(200, 1, 0.8, NaN).usedW, 160);
  // 枚数が小数なら切り捨て（入力欄は step=1）
  close(solarPower(200, 2.9, 0.8, "").panelW, 320);
});

test("空欄・0・負・不正：その他の関数と境界", () => {
  assert.ok(Number.isNaN(combinedCoef(0.8, "", 1)));
  assert.ok(Number.isNaN(combinedCoef(0.8, 0, 1)));
  assert.ok(Number.isNaN(combinedCoef(0.8, 1.01, 1)));
  assert.ok(Number.isNaN(combinedCoef(-0.8, 1, 1)));
  assert.ok(Number.isNaN(combinedCoef(NaN, 1, 1)));
  assert.ok(Number.isNaN(chargeAmountWh("", 0, 100)));
  assert.ok(Number.isNaN(chargeAmountWh(0, 0, 100)));
  assert.ok(Number.isNaN(chargeAmountWh(-1, 0, 100)));
  assert.ok(Number.isNaN(chargeAmountWh(1000, -1, 100)));
  assert.ok(Number.isNaN(chargeAmountWh(1000, 0, 101)));
  assert.ok(Number.isNaN(chargeAmountWh(1000, 101, 100)));
  close(chargeAmountWh(1000, 0, 0), 0);
  assert.ok(Number.isNaN(chargeHours(-1, 160)));
  assert.ok(Number.isNaN(chargeHours("", 160)));
  assert.ok(Number.isNaN(chargeHours(1000, 0)));
  assert.ok(Number.isNaN(chargeHours(1000, NaN)));
  assert.ok(Number.isNaN(dailyEnergyWh(0, 3.4)));
  assert.ok(Number.isNaN(dailyEnergyWh(160, 0)));
  assert.ok(Number.isNaN(dailyEnergyWh(160, -1)));
  assert.ok(Number.isNaN(dailyEnergyWh(160, "")));
  assert.ok(Number.isNaN(chargeDays(1000, 0)));
  assert.ok(Number.isNaN(chargeDays(-1, 544)));
  assert.ok(Number.isNaN(chargeDays("", 544)));
});
