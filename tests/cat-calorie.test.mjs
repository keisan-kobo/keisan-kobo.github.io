import test from "node:test";
import assert from "node:assert/strict";
import { WEIGHT_MAX, STAGES, KITTEN_WEEKS, TREAT_RATIO, rer, der, energyNeed, foodGrams, mixedFeeding, treatLimit } from "../src/tools/cat-calorie/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("定数：体重上限15kg、おやつ10%、係数は AAHA 2021（猫の列）・Merck の表と一致", () => {
  assert.equal(WEIGHT_MAX, 15);
  assert.equal(TREAT_RATIO, 0.1);
  // AAHA 2021 Box 1 猫：避妊去勢 1.2-1.4／未去勢 1.4-1.6／不活発・太りやすい 1.0／減量 0.8／成長 2.5
  assert.deepEqual([STAGES.neutered.factor, STAGES.neutered.factorMax], [1.2, 1.4]);
  assert.deepEqual([STAGES.intact.factor, STAGES.intact.factorMax], [1.4, 1.6]);
  assert.deepEqual([STAGES.prone.factor, STAGES.prone.factorMax], [1.0, 1.0]);
  assert.deepEqual([STAGES.loss.factor, STAGES.loss.factorMax], [0.8, 0.8]);
  assert.deepEqual([STAGES.kitten.factor, STAGES.kitten.factorMax], [2.5, 2.5]);
  // 環境省 5-1 の猫の表：10週250・20週130・30週100・40週80
  assert.deepEqual(KITTEN_WEEKS.map((k) => [k.weeks, k.perKg]), [[10, 250], [20, 130], [30, 100], [40, 80]]);
  // 環境省：成猫 不活発70・活発80
  assert.deepEqual(STAGES.neutered.env, { min: 70, max: 80 });
  assert.deepEqual(STAGES.prone.env, { min: 70, max: 70 });
});

test("手計算1：RER＝70×kg^0.75。1kg=70、4kg=70×2√2=197.99、0.1296kg=15.12、(81/16)kg=70×27/8=236.25", () => {
  close(rer(1), 70);
  close(rer(4), 140 * Math.SQRT2, 1e-5); // 4^0.75 = 2^1.5
  assert.equal(Math.round(rer(4)), 198);
  close(rer(0.1296), 15.12); // 0.1296 = 0.6^4 → ^0.75 = 0.216
  close(rer(5.0625), 236.25); // (3/2)^3 = 3.375
});

test("手計算2：AAHA 2021 の例（4.5kg → 4.5^0.75=3.09、RER 約216）と一致", () => {
  assert.equal(Math.round(rer(4.5)), 216);
  assert.equal(Math.round(rer(4.5) * 1.4), 303); // AAHA の例は犬だが式は同じ（216×1.4=302.4。AAHA は 302 と丸め表記）
});

test("手計算3：4kg 避妊去勢済み（本文の例）RER 197.99、×1.2=237.59、×1.4=277.19、環境省 280〜320", () => {
  const n = energyNeed(4, "neutered");
  assert.equal(n.valid, true);
  close(n.rer, 197.9899, 1e-3);
  close(n.kcal, 237.5879, 1e-3);
  close(n.kcalMax, 277.1859, 1e-3);
  assert.equal(Math.round(n.kcal), 238);
  assert.equal(Math.round(n.kcalMax), 277);
  assert.deepEqual([n.env.min, n.env.max, n.env.perKgMin, n.env.perKgMax], [280, 320, 70, 80]);
  // 本文：380kcal/100g のドライなら 238÷380×100 ≒ 63g
  assert.equal(Math.round(foodGrams(n.kcal, 380)), 63);
});

test("手計算4：未去勢 1.4〜1.6、太りやすい 1.0、減量 0.8、子猫 2.5（1kg：RER=70）", () => {
  const f = (s) => energyNeed(1, s);
  close(f("intact").kcal, 98); close(f("intact").kcalMax, 112);
  close(f("prone").kcal, 70); close(f("prone").kcalMax, 70);
  close(f("loss").kcal, 56);
  close(f("kitten").kcal, 175);
  assert.equal(f("loss").env, null); // 環境省に減量の表はない
  assert.equal(f("kitten").env, null); // 週齢未指定
});

test("手計算5：環境省の表（子猫）。10週 2.0kg=500、20週 3.0kg=390、30週 2.0kg=200、40週 4.0kg=320。表の 1.3kg/20週=169", () => {
  const e = (kg, w) => energyNeed(kg, "kitten", { kittenWeeks: w }).env;
  assert.equal(e(2, 10).min, 500);
  assert.equal(e(3, 20).min, 390);
  assert.equal(e(2, 30).min, 200);
  assert.equal(e(4, 40).min, 320);
  assert.equal(e(1.3, 20).min, 169);
  assert.equal(e(0.8, "10").min, 200); // 文字列の週齢（select の値）も可
  assert.equal(e(2, 15), null); // 表にない週齢
  assert.equal(e(2, undefined), null);
  // 成猫（不活発70・活発80）：4.0kg → 280／320、5.0kg → 350／400（環境省の表の最下行）
  const a = energyNeed(5, "neutered").env;
  assert.deepEqual([a.min, a.max], [350, 400]);
});

test("手計算6：フード量 g＝kcal÷(kcal/100g)×100。200kcal÷400→50g、238kcal÷380→62.6g、0kcal→0g", () => {
  close(foodGrams(200, 400), 50);
  close(foodGrams(238, 380), 62.631579, 1e-5);
  assert.equal(foodGrams(0, 380), 0);
  close(foodGrams(100, 80), 125); // ウェット 80kcal/100g
});

test("手計算7：ウェット＋おやつを引いてドライ。目標250、ドライ400、ウェット100g×80、おやつ20 → 残り150 → 37.5g", () => {
  const m = mixedFeeding(250, 400, 100, 80, 20);
  assert.equal(m.valid, true);
  assert.equal(m.wetKcal, 80);
  assert.equal(m.treatKcal, 20);
  assert.equal(m.remainKcal, 150);
  assert.equal(m.dryGrams, 37.5);
  assert.equal(m.over, false);
  // ウェット・おやつなし：全部ドライ（空欄・0・未指定のどれでも同じ）
  for (const [w, wk, t] of [["", "", ""], [0, "", 0], [undefined, undefined, undefined], [null, null, null]]) {
    const x = mixedFeeding(200, 400, w, wk, t);
    assert.equal(x.valid, true);
    assert.equal(x.dryGrams, 50);
    assert.equal(x.wetKcal, 0);
    assert.equal(x.treatKcal, 0);
  }
  // おやつだけ
  assert.equal(mixedFeeding(200, 400, "", "", 20).dryGrams, 45);
});

test("境界：残りがちょうど 0（over=false、ドライ 0g）／1 でも負（over=true、ドライ 0g、remain 0）", () => {
  const z = mixedFeeding(100, 400, 100, 80, 20); // 100−80−20=0
  assert.equal(z.valid, true);
  assert.equal(z.over, false);
  assert.equal(z.dryGrams, 0);
  assert.equal(z.remainKcal, 0);
  const o = mixedFeeding(100, 400, 100, 80, 21); // −1
  assert.equal(o.valid, true);
  assert.equal(o.over, true);
  assert.equal(o.dryGrams, 0);
  assert.equal(o.remainKcal, 0);
  assert.equal(o.wetKcal, 80);
  assert.equal(o.treatKcal, 21); // おやつの値は返る（負のドライ量は出さない）
  assert.equal(mixedFeeding(100, 400, 200, 80, 0).over, true);
});

test("ウェットの入力不備：量を入れて kcal/100g が空・0・負・文字なら invalid。量が 0・空なら kcal 不要", () => {
  for (const wk of ["", 0, -80, "abc", NaN, undefined]) assert.equal(mixedFeeding(250, 400, 70, wk, 0).valid, false, String(wk));
  assert.equal(mixedFeeding(250, 400, 0, "", 0).valid, true);
  assert.equal(mixedFeeding(250, 400, "", "", 0).valid, true);
});

test("空欄・0・負・文字：目標 0／負／空、ドライ kcal 0／負／空、ウェット量・おやつが負・文字は invalid", () => {
  for (const t of [0, -1, "", NaN, undefined]) assert.equal(mixedFeeding(t, 400, 0, 0, 0).valid, false, `target ${t}`);
  for (const d of [0, -380, "", NaN, undefined]) assert.equal(mixedFeeding(250, d, 0, 0, 0).valid, false, `dry ${d}`);
  assert.equal(mixedFeeding(250, 400, -1, 80, 0).valid, false);
  assert.equal(mixedFeeding(250, 400, "abc", 80, 0).valid, false);
  assert.equal(mixedFeeding(250, 400, 0, 0, -5).valid, false);
  assert.equal(mixedFeeding(250, 400, 0, 0, "abc").valid, false);
  assert.equal(mixedFeeding(250, 400, 0, 0, Infinity).valid, false);
  const bad = mixedFeeding(250, 0, 0, 0, 0);
  assert.ok(Number.isNaN(bad.dryGrams));
  for (const [k, c] of [[0, 380], [-1, 380], [10, 0], [10, -1], ["", 380], [10, ""], [NaN, 380], [Infinity, 380]]) {
    assert.ok(Number.isNaN(foodGrams(k, c)) || (k === 0 && c > 0), `${k},${c}`);
  }
  assert.ok(Number.isNaN(foodGrams(-1, 380)));
  assert.ok(Number.isNaN(foodGrams(100, 0)));
  assert.ok(Number.isNaN(foodGrams(100, -5)));
  assert.ok(Number.isNaN(foodGrams(Infinity, 380)));
});

test("体重の境界：0・負・空・文字・Infinity・15kg超は invalid（NaN）。15kg ちょうどは有効、下限は 0.1kg（0.1 は有効、0.0999 は invalid）", () => {
  for (const kg of [0, 0.0001, 0.0999, -0.1, -4, "", NaN, undefined, null, Infinity, 15.0001, 16, 100, "abc"]) {
    assert.ok(Number.isNaN(rer(kg)), `rer(${kg})`);
    const n = energyNeed(kg, "neutered");
    assert.equal(n.valid, false, `energyNeed(${kg})`);
    assert.ok(Number.isNaN(n.kcal));
  }
  assert.equal(energyNeed(15, "neutered").valid, true);
  close(rer(15), 70 * Math.pow(15, 0.75), 1e-5);
  assert.equal(Math.round(rer(15)), 534); // 15^0.75=7.6376 → 534.6
  assert.equal(energyNeed(0.1, "neutered").valid, true);
  close(rer(0.1), 70 * Math.pow(0.1, 0.75), 1e-5);
  assert.equal(energyNeed("4", "neutered").valid, false); // 文字列は不可（Number.isFinite が型を見る）。ui.js は num() で数値にして渡すので実害なし
  assert.equal(energyNeed(4, "dog").valid, false); // 未知のステージ
  assert.equal(energyNeed(4, undefined).valid, false);
});

test("自分で入れる係数：正で 6 以下ならそれを使う（幅なし）。0・負・6超は invalid。空欄・未指定はステージの係数", () => {
  const n = energyNeed(1, "neutered", { customFactor: 1.5 });
  assert.equal(n.valid, true);
  assert.equal(n.kcal, 105);
  assert.equal(n.kcalMax, 105);
  assert.equal(n.factor, 1.5);
  assert.equal(energyNeed(1, "neutered", { customFactor: 6 }).valid, true);
  for (const cf of [0, -1, 6.01, 7, " "]) assert.equal(energyNeed(1, "neutered", { customFactor: cf }).valid, false, String(cf));
  for (const cf of ["", undefined, null]) assert.equal(energyNeed(1, "neutered", { customFactor: cf }).kcal, 84, String(cf));
  assert.equal(energyNeed(1, "neutered", { customFactor: "abc" }).kcal, 84); // 数字でない文字は無視してステージの係数（number 入力では起きない）
  // 係数を自分で入れても環境省の値は変わらない
  assert.deepEqual(energyNeed(4, "neutered", { customFactor: 1.5 }).env, energyNeed(4, "neutered").env);
});

test("der：係数 0・負・空は NaN。体重が不正でも NaN", () => {
  close(der(4, 1.2), 237.587875, 1e-4);
  for (const f of [0, -1, "", undefined, NaN]) assert.ok(Number.isNaN(der(4, f)), String(f));
  assert.ok(Number.isNaN(der(0, 1.2)));
  assert.ok(Number.isNaN(der(16, 1.2)));
});

test("おやつの上限：目標の10%（238→23.8）。0・負・空は NaN。WSAVA の表（4kg 約22kcal）と同程度", () => {
  close(treatLimit(238), 23.8);
  close(treatLimit(250), 25);
  for (const t of [0, -1, "", NaN, undefined]) assert.ok(Number.isNaN(treatLimit(t)), String(t));
  // WSAVA の表は 4kg→22kcal（成猫の平均 220kcal の10%）。本ツールの避妊去勢済み（下限 1.2）は 23.8 で約 8% 差
  assert.ok(Math.abs(treatLimit(energyNeed(4, "neutered").kcal) - 22) < 2);
});

test("丸めと極端：浮動小数点の誤差が出ない（round6）。全ステージ×体重 0.1〜15kg の全件で有限・単調増加・係数順", () => {
  assert.equal(energyNeed(1, "neutered", { customFactor: 1.1 }).kcal, 77); // 70×1.1 = 77.00000000000001 を丸める
  let prev = 0;
  for (let kg = 0.1; kg <= 15 + 1e-9; kg += 0.1) {
    const k = Math.round(kg * 10) / 10;
    const r = rer(k);
    assert.ok(Number.isFinite(r) && r > prev, `kg=${k}`);
    prev = r;
    for (const key of Object.keys(STAGES)) {
      const n = energyNeed(k, key);
      assert.equal(n.valid, true);
      assert.ok(n.kcalMax >= n.kcal && n.kcal > 0);
      close(n.kcal, r * STAGES[key].factor, 1e-4);
    }
    // 係数の大小：減量 < 太りやすい < 避妊去勢 < 未去勢 < 子猫
    const kc = ["loss", "prone", "neutered", "intact", "kitten"].map((s) => energyNeed(k, s).kcal);
    assert.deepEqual([...kc].sort((a, b) => a - b), kc);
  }
  assert.ok(Number.isFinite(foodGrams(1e9, 1e-3)));
});
