import test from "node:test";
import assert from "node:assert/strict";
import { toBytes, transferSeconds, effectiveMBps, requiredMbps, formatDuration, SIZE_UNITS } from "../src/en/tools/transfer-time/calc.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("1 GB on 1 Gbps at 100% = 8 s; at 60% = 13.333 s", () => {
  close(transferSeconds(1, "GB", 1, "Gbps", 100), 8);
  close(transferSeconds(1, "GB", 1, "Gbps", 60), 8 / 0.6);
});
test("100 GB at 1 Gbps, 60% = 1333.33 s (about 22 min); 100% = 800 s", () => {
  close(transferSeconds(100, "GB", 1, "Gbps", 60), 1333.333333, 1e-4);
  close(transferSeconds(100, "GB", 1, "Gbps", 100), 800);
});
test("binary vs decimal: 1 GiB = 1,073,741,824 bytes; 1 TB = 1e12", () => {
  close(toBytes(1, "GiB"), 1073741824);
  close(toBytes(1, "TB"), 1e12);
  close(toBytes(1, "MiB"), 1048576);
  assert.equal(SIZE_UNITS.length, 6);
});
test("real speed: 1 Gbps at 60% = 75 MB/s; 100 Mbps at 100% = 12.5 MB/s", () => {
  close(effectiveMBps(1, "Gbps", 60), 75);
  close(effectiveMBps(100, "Mbps", 100), 12.5);
});
test("reverse: 100 GB in 10 min at 100% = 1333.33 Mbps", () => {
  close(requiredMbps(100, "GB", 600, 100), 1333.333333, 1e-4);
});
test("invalid input -> NaN; English duration format", () => {
  assert.ok(Number.isNaN(transferSeconds(-1, "GB", 1, "Gbps", 60)));
  assert.ok(Number.isNaN(transferSeconds(1, "GB", 1, "Gbps", 0)));
  assert.equal(formatDuration(8), "8 sec");
  assert.equal(formatDuration(1334), "22 min 14 sec");
  assert.equal(formatDuration(3725), "1 h 2 min 5 sec");
});

// --- verifier additions (hand-calculated) ---
test("zero / blank / over-100 inputs -> NaN", () => {
  assert.ok(Number.isNaN(transferSeconds(0, "GB", 1, "Gbps", 60)));
  assert.ok(Number.isNaN(transferSeconds(1, "GB", 0, "Gbps", 60)));
  assert.ok(Number.isNaN(transferSeconds(NaN, "GB", 1, "Gbps", 60)));
  assert.ok(Number.isNaN(transferSeconds(1, "GB", 1, "Gbps", 100.01)));
  assert.ok(Number.isNaN(transferSeconds(1, "XB", 1, "Gbps", 60)));
  assert.ok(Number.isNaN(requiredMbps(1, "GB", 0, 60)));
  assert.ok(Number.isNaN(effectiveMBps(1, "Gbps", 0)));
});
test("bits vs bytes: 1 MB at 8 Mbps = 1 s; 1 GB at 100 Mbps = 80 s", () => {
  close(transferSeconds(1, "MB", 8, "Mbps", 100), 1);
  close(transferSeconds(1, "GB", 100, "Mbps", 100), 80);
});
test("binary vs decimal: 1 TiB at 1 Gbps = 2^40 x 8 / 1e9 = 8796.093022 s; 1 GiB vs 1 GB ratio 1.073741824", () => {
  close(transferSeconds(1, "TiB", 1, "Gbps", 100), 8796.093022, 1e-5);
  close(transferSeconds(1, "GiB", 1, "Gbps", 100) / transferSeconds(1, "GB", 1, "Gbps", 100), 1.073741824, 1e-6);
});
test("round trip: required Mbps for 100 GB in 800 s is 1000 (100%) / 1666.667 (60%); feeding it back gives 800 s", () => {
  close(requiredMbps(100, "GB", 800, 100), 1000);
  const m = requiredMbps(100, "GB", 800, 60);
  close(m, 1666.666667, 1e-5);
  close(transferSeconds(100, "GB", m, "Mbps", 60), 800, 1e-4);
});
test("formatDuration edges: 0, 59.96 rounds to 1 min, 90000 s = 1 d 1 h, 86400 = 1 d, NaN", () => {
  assert.equal(formatDuration(0), "0 sec");
  assert.equal(formatDuration(59.96), "1 min");
  assert.equal(formatDuration(90000), "1 d 1 h");
  assert.equal(formatDuration(86400), "1 d");
  assert.equal(formatDuration(NaN), "—");
});
test("extreme: 1 TB at 1 Mbps, 1% = 8e12 / 1e4 = 8e8 s; effective speed 1 Gbps at 1% = 1.25 MB/s", () => {
  close(transferSeconds(1, "TB", 1, "Mbps", 1), 8e8, 1);
  close(effectiveMBps(1, "Gbps", 1), 1.25);
});
