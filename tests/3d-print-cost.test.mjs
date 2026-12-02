import test from "node:test";
import assert from "node:assert/strict";
import { printCost, MAX_LOSS } from "../src/tools/3d-print-cost/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// ページの初期値（body.html）：2,200円/1,000g、45g、ロス5%、3時間30分、120W、31円/kWh
const DEFAULT = { spoolPrice: 2200, spoolWeight: 1000, usedG: 45, lossPct: 5, hours: 3, minutes: 30, watts: 120, tariff: 31 };

test("通常（ページ初期値）：材料99 / 0.42kWh / 電気13.02 / ロス込み 112.02÷0.95 = 117.9158", () => {
  const r = printCost(DEFAULT);
  assert.equal(r.valid, true);
  close(r.pricePerG, 2.2);
  close(r.material, 99);
  close(r.hours, 3.5);
  close(r.kwh, 0.42);
  close(r.electricity, 13.02);
  close(r.depreciation, 0);
  close(r.consumable, 0);
  close(r.perPiece, 112.02 / 0.95);
  close(r.lossAmount, 112.02 / 0.95 - 112.02);
  close(r.total, r.perPiece);
  assert.equal(r.price, null); // 利益率が空欄なら価格目安は出さない
});

test("解説文の数値例：2.2円/g・材料99円・0.42kWh・電気代約13円・（99＋13）÷0.95 ≒ 118円・ロス5%で約5.3%増", () => {
  const r = printCost(DEFAULT);
  close(r.pricePerG, 2.2);
  assert.equal(Math.round(r.electricity), 13);
  assert.equal(Math.round((99 + 13) / 0.95), 118);
  assert.equal(Math.round(r.perPiece), 118);
  close(Math.round((1 / 0.95 - 1) * 1000) / 10, 5.3);
});

test("ロス率 0%：上乗せなし。原価 = 材料 + 電気代 = 112.02", () => {
  const r = printCost({ ...DEFAULT, lossPct: 0 });
  close(r.perPiece, 112.02);
  close(r.lossAmount, 0);
});

test("ロス率 空欄・未指定は 0% 扱い", () => {
  for (const lossPct of ["", undefined, null]) {
    const r = printCost({ ...DEFAULT, lossPct });
    assert.equal(r.valid, true);
    close(r.perPiece, 112.02);
  }
});

test("ロス率 90%（上限ちょうど）：(99+13.02)÷0.1 = 1120.2 / 90.01% 以上と負・数字以外は不正", () => {
  assert.equal(MAX_LOSS, 0.9);
  const r = printCost({ ...DEFAULT, lossPct: 90 });
  assert.equal(r.valid, true);
  close(r.perPiece, 1120.2, 1e-9);
  close(r.lossAmount, 1120.2 - 112.02, 1e-9);
  for (const lossPct of [90.01, 91, 100, 99.9, -1, -0.1, "abc", NaN]) {
    const x = printCost({ ...DEFAULT, lossPct });
    assert.equal(x.valid, false, `lossPct=${lossPct}`);
    assert.ok(typeof x.reason === "string" && x.reason.length > 0);
  }
});

test("任意項目が空欄なら 0：材料費だけ（3,000円/1,000g、100g → 300円）。時間 0 の警告つき", () => {
  const r = printCost({ spoolPrice: 3000, spoolWeight: 1000, usedG: 100, lossPct: "", hours: "", minutes: "", watts: "", tariff: "", machinePrice: "", machineLifeH: "", consumablePerH: "", packaging: "", qty: "", marginPct: "", feePct: "" });
  assert.equal(r.valid, true);
  close(r.material, 300);
  close(r.electricity, 0);
  close(r.depreciation, 0);
  close(r.consumable, 0);
  close(r.perPiece, 300);
  assert.equal(r.qty, 1);
  assert.equal(r.price, null);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /プリント時間が 0/);
});

test("必須項目（価格・重さ・使用量）が空欄・0・負なら valid:false", () => {
  for (const patch of [{ spoolPrice: "" }, { spoolPrice: 0 }, { spoolPrice: -1 }, { spoolWeight: "" }, { spoolWeight: 0 }, { usedG: "" }, { usedG: 0 }, { usedG: -5 }, { usedG: NaN }, { usedG: "abc" }]) {
    assert.equal(printCost({ ...DEFAULT, ...patch }).valid, false, JSON.stringify(patch));
  }
  assert.equal(printCost().valid, false);
});

test("任意項目の負の値・数字以外は不正（0以上のみ）", () => {
  for (const k of ["hours", "minutes", "watts", "tariff", "machinePrice", "machineLifeH", "consumablePerH", "packaging", "marginPct", "feePct"]) {
    assert.equal(printCost({ ...DEFAULT, [k]: -1 }).valid, false, `${k}=-1`);
    assert.equal(printCost({ ...DEFAULT, [k]: "abc" }).valid, false, `${k}=abc`);
  }
});

test("償却・消耗品・梱包（BOOTH版サンプルと同じ値）：187.8533÷0.95 = 197.7404、+梱包30、4個で総額910.96", () => {
  // 材料99 + 電気13.02 + 償却 50000÷3000×3.5=58.3333 + 消耗品 5×3.5=17.5
  const r = printCost({ ...DEFAULT, machinePrice: 50000, machineLifeH: 3000, consumablePerH: 5, packaging: 30, qty: 4 });
  close(r.depreciation, 50000 / 3000 * 3.5);
  close(r.consumable, 17.5);
  const base = 99 + 13.02 + 58.33333333333333 + 17.5;
  close(base, 187.85333333333333, 1e-9);
  close(r.perPiece, base / 0.95 + 30, 1e-9);
  close(r.perPiece, 227.740351, 1e-6);
  close(r.packaging, 30);
  assert.equal(r.qty, 4);
  close(r.total, 4 * (base / 0.95 + 30), 1e-9);
  close(r.total, 910.961404, 1e-6);
  assert.deepEqual(r.warnings, []);
});

test("本体価格だけで稼働時間が空欄 → 償却0円＋警告。稼働時間だけ（価格なし）は償却0で警告なし", () => {
  const a = printCost({ ...DEFAULT, machinePrice: 50000 });
  close(a.depreciation, 0);
  assert.equal(a.warnings.length, 1);
  assert.match(a.warnings[0], /想定稼働時間/);
  const b = printCost({ ...DEFAULT, machineLifeH: 3000 });
  close(b.depreciation, 0);
  assert.deepEqual(b.warnings, []);
});

test("個数：空欄=1、5個で総額=1個原価×5。0・小数・負は不正", () => {
  const one = printCost({ ...DEFAULT, qty: "" });
  assert.equal(one.qty, 1);
  const five = printCost({ ...DEFAULT, qty: 5 });
  assert.equal(five.qty, 5);
  close(five.total, five.perPiece * 5);
  close(five.total, 112.02 / 0.95 * 5);
  for (const qty of [0, 2.5, -1]) assert.equal(printCost({ ...DEFAULT, qty }).valid, false, `qty=${qty}`);
});

test("時間と分：1時間20分 = 1.3333h、120W → 0.16kWh、電気代 4.96円。分だけ・時間だけでも可", () => {
  const r = printCost({ ...DEFAULT, lossPct: 0, usedG: 1, hours: 1, minutes: 20 });
  close(r.hours, 4 / 3);
  close(r.kwh, 0.16);
  close(r.electricity, 0.16 * 31);
  const m = printCost({ ...DEFAULT, hours: "", minutes: 90 });
  close(m.hours, 1.5);
  const h = printCost({ ...DEFAULT, hours: 2, minutes: "" });
  close(h.hours, 2);
});

test("販売価格：原価117.9158、手数料10%・利益率30% → ÷0.6 = 196.53 → 200円。手数料20円、手取り62.08円", () => {
  const r = printCost({ ...DEFAULT, marginPct: 30, feePct: 10 });
  assert.equal(r.price.ok, true);
  assert.equal(r.price.sell, 200);
  close(r.price.feeYen, 20);
  close(r.price.profit, 200 - 20 - 112.02 / 0.95, 1e-9);
  close(r.price.profit, 62.084211, 1e-6);
  close(r.price.profitRate, r.price.profit / 200, 1e-12);
  close(r.price.sellTotal, 200);
});

test("販売価格（BOOTH版 VERIFY.md の代表値）：原価687.74、手数料10%・利益率30% → 1,146.23 → 1,150円、手数料115、手取り347.26", () => {
  // BOOTH: (457.74+230)÷(1−0.10−0.30)=1146.2 → 10円切上げ 1,150、手取り 1,150−115−230−457.74=347.26
  // こちらは「梱包など」に 200+60+230 = 490 を入れて原価を 687.74 にそろえる
  const r = printCost({ ...DEFAULT, machinePrice: 50000, machineLifeH: 3000, consumablePerH: 5, packaging: 490, qty: 2, marginPct: 30, feePct: 10 });
  close(r.perPiece, 687.740351, 1e-6);
  assert.equal(r.price.sell, 1150);
  close(r.price.feeYen, 115);
  close(r.price.profit, 347.259649, 1e-6);
  assert.equal(r.price.sellTotal, 2300);
  close(r.price.profitTotal, 694.519298, 1e-6);
});

test("販売価格の切り上げ境界：ちょうど割り切れる値は繰り上げない（700÷0.7=1000、1÷0.1=10）、1円超えたら次の10円", () => {
  const mk = (P, fee, margin) => printCost({ spoolPrice: P, spoolWeight: 1, usedG: 1, feePct: fee, marginPct: margin }).price.sell;
  assert.equal(mk(700, 0, 30), 1000);
  assert.equal(mk(701, 0, 30), 1010); // 1001.43 → 1010
  assert.equal(mk(1, 30, 60), 10);
  assert.equal(mk(1, 0, 50), 10); // 2 → 10
  assert.equal(mk(5, 0, 50), 10); // 10 → 10
  assert.equal(mk(6, 0, 50), 20); // 12 → 20
  assert.equal(mk(100, 0, 0.0001), 110); // 100.0001 → 110（0.0001% でも上乗せがあれば切り上げ）
  assert.equal(mk(3, 10, 40), 10); // 3÷0.5 = 6 → 10
  assert.equal(mk(250, 10, 40), 500); // 250÷0.5 = 500 → 500
});

test("販売価格：roundUnit を指定すればその単位（1円単位・100円単位）", () => {
  const base = { ...DEFAULT, marginPct: 30, feePct: 10 };
  assert.equal(printCost({ ...base, roundUnit: 1 }).price.sell, 197); // 196.53 → 197
  assert.equal(printCost({ ...base, roundUnit: 100 }).price.sell, 200);
  assert.equal(printCost({ ...base, roundUnit: 0 }).price.sell, 200); // 0 以下は既定の 10
});

test("不正値：手数料率＋利益率が 100% 以上なら price.ok:false（本体は valid:true のまま）", () => {
  for (const [fee, margin] of [[50, 50], [60, 40], [70, 40], [0, 100], [99, 1], [100, 0.0001], [30, 70]]) {
    const r = printCost({ ...DEFAULT, feePct: fee, marginPct: margin });
    assert.equal(r.valid, true);
    assert.equal(r.price.ok, false, `fee=${fee} margin=${margin}`);
    assert.match(r.price.reason, /100%/);
  }
  // 100% 未満ならちゃんと出る
  const ok = printCost({ ...DEFAULT, spoolPrice: 10, spoolWeight: 1, usedG: 1, lossPct: 0, hours: 0, minutes: 0, feePct: 50, marginPct: 49 });
  assert.equal(ok.price.ok, true);
  assert.equal(ok.price.sell, 1000); // 10 ÷ 0.01 = 1000
});

test("利益率が空欄・0 なら価格目安は出さない（手数料だけ入っていても出さない）", () => {
  assert.equal(printCost({ ...DEFAULT, marginPct: "" }).price, null);
  assert.equal(printCost({ ...DEFAULT, marginPct: 0, feePct: 10 }).price, null);
  assert.equal(printCost({ ...DEFAULT, feePct: 10 }).price, null);
});

test("浮動小数点：原価 ÷（1−手数料率−利益率）の10円切り上げが1段ずれない（整数演算と全件比較）", () => {
  // 原価を整数円（ロス0・材料のみ）にして、正解を整数だけで計算：ceil(P×100 ÷ ((100−f−m)×10)) × 10
  // 単純に Math.ceil(raw / 10) とすると 23万件超でずれる（例：1円・手数料30%・利益率60% → 10円のはずが 20円）
  let n = 0;
  for (let P = 1; P <= 600; P++) {
    for (let f = 0; f <= 60; f++) {
      for (let m = 1; m <= 60; m++) {
        if (f + m >= 100) continue;
        const d = 100 - f - m;
        const exact = Math.floor((P * 100 + d * 10 - 1) / (d * 10)) * 10;
        const sell = printCost({ spoolPrice: P, spoolWeight: 1, usedG: 1, feePct: f, marginPct: m }).price.sell;
        if (sell !== exact) assert.fail(`P=${P} fee=${f} margin=${m}: ${sell} != ${exact}`);
        n++;
      }
    }
  }
  assert.ok(n > 1_000_000);
});

test("浮動小数点：少数の原価（ロスあり）でも、割り切れる境界を越えない値は繰り上げない", () => {
  // 原価がちょうど 70円になるように：材料 66.5 ÷ 0.95 = 70（浮動小数点では 70.00000000000001 になりうる）
  const r = printCost({ spoolPrice: 665, spoolWeight: 1000, usedG: 100, lossPct: 5, marginPct: 30 });
  close(r.perPiece, 70, 1e-9);
  assert.equal(r.price.sell, 100); // 70 ÷ 0.7 = 100
});

test("手数料・利益の整合：sell = 手数料 + 手取り + 原価", () => {
  const r = printCost({ ...DEFAULT, machinePrice: 80000, machineLifeH: 4000, consumablePerH: 10, packaging: 50, qty: 3, marginPct: 25, feePct: 12 });
  const p = r.price;
  close(p.feeYen + p.profit + r.perPiece, p.sell, 1e-9);
  close(p.profitTotal, p.profit * 3);
  close(p.sellTotal, p.sell * 3);
  assert.ok(p.profitRate >= 0.25 - 1e-12); // 切り上げているので目標利益率以上
});

test("表示の丸め（ui.js と同じ fmt）：原価 117.9、材料 99.0 → '99'、kWh 0.42、電気代 13.0、利益率", () => {
  const fmt = (n, d = 0) => n.toLocaleString("ja-JP", { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const r = printCost({ ...DEFAULT, marginPct: 30, feePct: 10 });
  assert.equal(fmt(r.perPiece, 1), "117.9");
  assert.equal(fmt(r.material, 1) + " 円", "99 円");
  assert.equal(fmt(r.pricePerG, 2), "2.2");
  assert.equal(fmt(r.kwh, 3), "0.42");
  assert.equal(fmt(r.electricity, 1), "13");
  assert.equal(fmt(r.lossAmount, 1), "5.9");
  assert.equal(fmt(r.price.profit, 1), "62.1");
  assert.equal(fmt(r.price.profitRate * 100, 1), "31"); // 62.084/200 = 31.04% → 小数1桁で「31」と表示（目標30%以上）
});

test("極端な値：大きな個数・長時間でも有限（NaN・Infinity にならない）", () => {
  const r = printCost({ ...DEFAULT, hours: 500, minutes: 59, qty: 100000, machinePrice: 1e7, machineLifeH: 1, marginPct: 90, feePct: 9 });
  assert.equal(r.valid, true);
  for (const k of ["material", "electricity", "depreciation", "perPiece", "total"]) assert.ok(Number.isFinite(r[k]), k);
  assert.ok(Number.isFinite(r.price.sell));
});
