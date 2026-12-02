import test from "node:test";
import assert from "node:assert/strict";
import { RAID_LEVELS, raidUsable, tbToTiB, nasPower } from "../src/tools/nas-raid/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("手計算1（本文の例）：8TB×4台 RAID 5 → (4-1)×8=24TB、合計32TB、失う8TB、効率75%、OS表示 24e12/2^40≒21.83TiB", () => {
  const r = raidUsable("raid5", 4, 8);
  assert.equal(r.ok, true);
  close(r.usableTB, 24);
  close(r.rawTB, 32);
  close(r.lostTB, 8);
  close(r.efficiency, 0.75);
  close(tbToTiB(r.usableTB), 21.827873, 1e-5);
});

test("手計算2（FAQ）：4TB×4台 RAID 5=12TB（≒10.91TiB）、RAID 6=8TB、RAID 10=8TB、RAID 0=16TB、RAID 1=4TB", () => {
  close(raidUsable("raid5", 4, 4).usableTB, 12);
  close(tbToTiB(12), 10.913936, 1e-5);
  close(raidUsable("raid6", 4, 4).usableTB, 8);
  close(raidUsable("raid10", 4, 4).usableTB, 8);
  close(raidUsable("raid0", 4, 4).usableTB, 16);
  close(raidUsable("raid1", 4, 4).usableTB, 4);
});

test("RAID 6 は (n-2)台分、RAID 5 は (n-1)台分、RAID 10 は n/2 台分：6台×10TB", () => {
  close(raidUsable("raid5", 6, 10).usableTB, 50);
  close(raidUsable("raid6", 6, 10).usableTB, 40);
  close(raidUsable("raid10", 6, 10).usableTB, 30);
  close(raidUsable("raid0", 6, 10).usableTB, 60);
  close(raidUsable("raid1", 6, 10).usableTB, 10);
});

test("最小台数：RAID 0/1=2、RAID 5=3、RAID 6/10=4。1つ下は ok:false", () => {
  assert.deepEqual(RAID_LEVELS.map((l) => [l.key, l.min]), [["raid0", 2], ["raid1", 2], ["raid5", 3], ["raid6", 4], ["raid10", 4]]);
  for (const [lv, min] of [["raid0", 2], ["raid1", 2], ["raid5", 3], ["raid6", 4], ["raid10", 4]]) {
    assert.equal(raidUsable(lv, min, 4).ok, true, `${lv} ${min}`);
    const below = raidUsable(lv, min - 1, 4);
    assert.equal(below.ok, false, `${lv} ${min - 1}`);
    assert.ok(below.reason.length > 0);
  }
});

test("RAID 10 は奇数台不可（5・7台）、偶数台は可（4・6・8）。RAID 5/6 は奇数台でも可", () => {
  assert.equal(raidUsable("raid10", 5, 4).ok, false);
  assert.match(raidUsable("raid10", 5, 4).reason, /偶数/);
  assert.equal(raidUsable("raid10", 7, 4).ok, false);
  for (const n of [4, 6, 8]) assert.equal(raidUsable("raid10", n, 4).ok, true);
  assert.equal(raidUsable("raid5", 5, 4).ok, true);
  assert.equal(raidUsable("raid6", 5, 4).ok, true);
});

test("0・空欄・不正：台数 0・空・小数・負・文字、容量 0・空・負・文字・Infinity、未知の RAID は ok:false", () => {
  for (const n of [0, "", null, undefined, 2.5, -4, "abc", NaN]) assert.equal(raidUsable("raid5", n, 4).ok, false, String(n));
  for (const tb of [0, "", null, undefined, -1, "abc", NaN, Infinity]) assert.equal(raidUsable("raid5", 4, tb).ok, false, String(tb));
  assert.equal(raidUsable("raid99", 4, 4).ok, false);
  assert.equal(raidUsable(undefined, 4, 4).ok, false);
});

test("文字列の数字（フォーム値）や小数容量：'4' '8'、0.1TB×4台 RAID 5 = 0.3TB（浮動小数点の誤差なし）", () => {
  close(raidUsable("raid5", "4", "8").usableTB, 24);
  assert.equal(raidUsable("raid5", 4, 0.1).usableTB, 0.3);
  assert.equal(raidUsable("raid6", 4, 0.1).usableTB, 0.2);
});

test("故障耐性の文言：RAID 0 は冗長性なし、RAID 1 は n-1 台、RAID 5=1台、RAID 6=2台", () => {
  assert.match(raidUsable("raid0", 2, 4).tolerance, /冗長性なし/);
  assert.match(raidUsable("raid1", 3, 4).tolerance, /2台まで/);
  assert.match(raidUsable("raid1", 2, 4).tolerance, /1台まで/);
  assert.match(raidUsable("raid5", 3, 4).tolerance, /1台まで/);
  assert.match(raidUsable("raid6", 4, 4).tolerance, /2台まで/);
});

test("TB→TiB：1TB=10^12/2^40≒0.909495、4TB≒3.637979（説明文の「約3.6TiB」）、0=0、負・NaN は NaN", () => {
  close(tbToTiB(1), 0.909495);
  close(tbToTiB(4), 3.637979);
  assert.equal(tbToTiB(0), 0);
  for (const x of [-1, NaN, Infinity, undefined]) assert.ok(Number.isNaN(tbToTiB(x)), String(x));
});

test("電気代（本文の例）：30W×24h=0.72kWh/日、30日=21.6kWh→669.6円、365日=262.8kWh→8,146.8円（31円/kWh）", () => {
  const p = nasPower(30, 31);
  close(p.kwhPerDay, 0.72);
  close(p.kwhMonth, 21.6);
  close(p.kwhYear, 262.8);
  close(p.yenMonth, 669.6, 1e-6);
  close(p.yenYear, 8146.8, 1e-6);
});

test("電気代：0W・単価0は 0円（有効）、空欄・負・NaN は null、極端値は有限", () => {
  assert.equal(nasPower(0, 31).yenMonth, 0);
  assert.equal(nasPower(30, 0).yenYear, 0);
  for (const [w, pr] of [["", 31], [30, ""], [-1, 31], [30, -1], [NaN, 31], [30, NaN], [Infinity, 31], [undefined, 31]]) assert.equal(nasPower(w, pr), null, `${w},${pr}`);
  const big = nasPower(1e6, 1000);
  assert.ok(Number.isFinite(big.yenYear));
  close(big.kwhMonth, (1e6 * 24 * 30) / 1000, 1e-3);
});

test("極端値：RAID 6 を 1000台×1000TB でも有限、効率 = 998/1000", () => {
  const r = raidUsable("raid6", 1000, 1000);
  assert.equal(r.ok, true);
  close(r.usableTB, 998000);
  close(r.efficiency, 0.998);
});
