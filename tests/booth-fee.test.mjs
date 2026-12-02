import test from "node:test";
import assert from "node:assert/strict";
import { FEE_RATE_PERMILLE, FEE_FIXED, boothFee, feeFromPrice, priceFromNet } from "../src/tools/booth-fee/calc.js";

// 根拠：BOOTH「サービス利用料改定のお知らせ」https://booth.pm/announcements/832
// （5.6%＋45円、小数点以下切り上げ、2025-10-28 13時以降の注文）

test("定数：5.6%＋45円", () => {
  assert.equal(FEE_RATE_PERMILLE, 56);
  assert.equal(FEE_FIXED, 45);
});

test("手数料（手計算）", () => {
  assert.equal(boothFee(0), 0); // 無料配布は0円とする前提
  assert.equal(boothFee(1), 46); // 0.056→1 ＋45
  assert.equal(boothFee(100), 51); // 5.6→6 ＋45
  assert.equal(boothFee(1000), 101); // 56 ＋45
  assert.equal(boothFee(1250), 115); // 70ちょうど（切り上げで増えない）＋45
  assert.equal(boothFee(1251), 116); // 70.056→71 ＋45
  assert.equal(boothFee(10000), 605);
  assert.equal(boothFee(1e7), 560045);
});

test("価格→手取り：負の手取り・手取り0の境界", () => {
  const r = feeFromPrice(1000);
  assert.deepEqual([r.fee, r.net, r.negative], [101, 899, false]);
  assert.equal(feeFromPrice(45).net, -3); // 2.52→3 ＋45＝48
  assert.equal(feeFromPrice(45).negative, true);
  assert.equal(feeFromPrice(48).net, 0); // 2.688→3 ＋45＝48
  assert.equal(feeFromPrice(49).net, 1);
  assert.equal(feeFromPrice(0).net, 0);
  assert.equal(feeFromPrice(0).ratio, 0);
  assert.ok(Math.abs(feeFromPrice(1000).ratio - 0.101) < 1e-12);
});

test("逆算（手計算）：目標1,000円→価格1,107円（手数料107）", () => {
  const r = priceFromNet(1000);
  assert.deepEqual([r.price, r.fee, r.net], [1107, 107, 1000]);
  assert.equal(1106 - boothFee(1106), 999); // 1つ下では足りない
  assert.equal(priceFromNet(1).price, 49);
  assert.equal(priceFromNet(0).price, 0);
});

test("逆算は常に最小価格：目標 1〜3000 を総当たりで確認", () => {
  for (let t = 1; t <= 3000; t++) {
    const p = priceFromNet(t).price;
    assert.ok(p - boothFee(p) >= t, `目標 ${t}：価格 ${p} で足りる`);
    assert.ok(p - 1 - boothFee(p - 1) < t, `目標 ${t}：価格 ${p - 1} では足りない`);
  }
});

test("逆算：極端な値（1,000万円）", () => {
  const p = priceFromNet(1e7).price;
  assert.ok(p - boothFee(p) >= 1e7);
  assert.ok(p - 1 - boothFee(p - 1) < 1e7);
});

test("不正入力", () => {
  for (const v of ["", null, undefined, "abc", -1, 10.5]) {
    assert.equal(feeFromPrice(v).valid, false, String(v));
    assert.equal(priceFromNet(v).valid, false, String(v));
  }
  assert.equal(feeFromPrice("1000").fee, 101);
});
