import test from "node:test";
import assert from "node:assert/strict";
import { SIZE_UNITS, SPEED_UNITS, toBytes, transferSeconds, effectiveMBps, requiredMbps, formatDuration } from "../src/tools/transfer-time/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("単位表：MB=1e6, GB=1e9, TB=1e12, MiB=2^20, GiB=2^30, TiB=2^40、Mbps=1e6, Gbps=1e9", () => {
  const b = Object.fromEntries(SIZE_UNITS.map((u) => [u.key, u.bytes]));
  assert.deepEqual(b, { MB: 1e6, GB: 1e9, TB: 1e12, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 });
  assert.deepEqual(Object.fromEntries(SPEED_UNITS.map((u) => [u.key, u.bps])), { Mbps: 1e6, Gbps: 1e9 });
});

test("手計算1（FAQ）：1GB・1Gbps・100% = 8秒、60% = 13.333秒、1Gbps = 125MB/s", () => {
  close(transferSeconds(1, "GB", 1, "Gbps", 100), 8);
  close(transferSeconds(1, "GB", 1, "Gbps", 60), 13.333333);
  close(effectiveMBps(1, "Gbps", 100), 125);
  close(effectiveMBps(1, "Gbps", 60), 75);
});

test("手計算2（本文）：100GB・1Gbps・60% = 1333.33秒（22分13秒）、100% = 800秒（13分20秒）", () => {
  const s = transferSeconds(100, "GB", 1, "Gbps", 60);
  close(s, 1333.333333);
  assert.equal(formatDuration(s), "22分13秒");
  assert.equal(transferSeconds(100, "GB", 1, "Gbps", 100), 800);
  assert.equal(formatDuration(800), "13分20秒");
});

test("10進と2進の差：1GiB は 1GB の 1.073741824 倍、1GiB・8Mbps = 1073.741824秒、1MiB・8Mbps = 1.048576秒", () => {
  assert.equal(toBytes(1, "GiB"), 1073741824);
  close(transferSeconds(1, "GiB", 8, "Mbps", 100) / transferSeconds(1, "GB", 8, "Mbps", 100), 1.073741824, 1e-9);
  close(transferSeconds(1, "GiB", 8, "Mbps", 100), 1073.741824);
  close(transferSeconds(1, "MiB", 8, "Mbps", 100), 1.048576);
  close(transferSeconds(1, "TB", 1, "Gbps", 100), 8000);
  close(transferSeconds(1, "TiB", 1, "Gbps", 100), 8796.093022, 1e-5);
});

test("ビット/バイト：1MB・8Mbps=1秒、1MB・1Mbps=8秒、100Mbps は 12.5MB/s、2.5Gbps×90% は 281.25MB/s", () => {
  close(transferSeconds(1, "MB", 8, "Mbps", 100), 1);
  close(transferSeconds(1, "MB", 1, "Mbps", 100), 8);
  close(effectiveMBps(100, "Mbps", 100), 12.5);
  close(effectiveMBps(2.5, "Gbps", 90), 281.25);
});

test("逆算：100GB を 800秒・100% → 1000Mbps、60% 見込みで 1666.67Mbps、1GB を 600秒・100% → 13.333Mbps", () => {
  close(requiredMbps(100, "GB", 800, 100), 1000);
  close(requiredMbps(100, "GB", 800, 60), 1666.666667, 1e-5);
  close(requiredMbps(1, "GB", 600, 100), 13.333333);
});

test("往復一致：順算した秒を逆算に入れると元の速度に戻る（単位・実効率を変えて）", () => {
  for (const [sz, su, sp, spu, eff] of [[100, "GB", 1, "Gbps", 60], [3.5, "GiB", 300, "Mbps", 40], [2, "TiB", 2.5, "Gbps", 90], [750, "MB", 50, "Mbps", 100], [1, "TB", 10, "Gbps", 70]]) {
    const s = transferSeconds(sz, su, sp, spu, eff);
    const back = requiredMbps(sz, su, s, eff);
    const mbps = sp * (spu === "Gbps" ? 1000 : 1);
    close(back / mbps, 1, 1e-6);
  }
});

test("0・空欄・負・不正：サイズ・速度・実効率・秒が 0/空/負/NaN/不明単位なら NaN。実効率 0 と 100 超は不正", () => {
  for (const x of [0, -1, "", NaN, Infinity, undefined, "5"]) {
    assert.ok(Number.isNaN(transferSeconds(x, "GB", 1, "Gbps", 60)), `size ${x}`);
    assert.ok(Number.isNaN(transferSeconds(1, "GB", x, "Gbps", 60)), `speed ${x}`);
  }
  for (const e of [0, -5, 100.01, 101, NaN, undefined]) {
    assert.ok(Number.isNaN(transferSeconds(1, "GB", 1, "Gbps", e)), `eff ${e}`);
    assert.ok(Number.isNaN(effectiveMBps(1, "Gbps", e)), `eff ${e}`);
    assert.ok(Number.isNaN(requiredMbps(1, "GB", 10, e)), `eff ${e}`);
  }
  assert.ok(Number.isNaN(transferSeconds(1, "KB", 1, "Gbps", 60)));
  assert.ok(Number.isNaN(transferSeconds(1, "GB", 1, "Tbps", 60)));
  for (const sec of [0, -1, NaN, ""]) assert.ok(Number.isNaN(requiredMbps(1, "GB", sec, 60)), `sec ${sec}`);
});

test("formatDuration：8秒、13.3秒、60秒=1分、3661=1時間1分1秒、86400=1日、90061=1日1時間1分（日があると秒は省略）、負・NaN は —", () => {
  assert.equal(formatDuration(8), "8秒");
  assert.equal(formatDuration(13.3333), "13.3秒");
  assert.equal(formatDuration(60), "1分");
  assert.equal(formatDuration(3661), "1時間1分1秒");
  assert.equal(formatDuration(86400), "1日");
  assert.equal(formatDuration(90061), "1日1時間1分");
  assert.equal(formatDuration(-1), "—");
  assert.equal(formatDuration(NaN), "—");
  assert.equal(formatDuration(0), "0秒");
});

test("極端値：1TiB を 1Mbps・1%、1e-6MB を 1Gbps で有限・非負。0.5%（案内の 1〜100% 外）でも計算はできる", () => {
  const a = transferSeconds(1, "TiB", 1, "Mbps", 1);
  assert.ok(Number.isFinite(a) && a > 0);
  close(a, (2 ** 40 * 8) / (1e6 * 0.01), 1);
  const b = transferSeconds(1e-6, "MB", 1, "Gbps", 100);
  assert.ok(Number.isFinite(b) && b >= 0);
  assert.ok(Number.isFinite(transferSeconds(1, "GB", 1, "Mbps", 0.5)));
});
