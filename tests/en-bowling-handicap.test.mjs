import test from "node:test";
import assert from "node:assert/strict";
import { bowlingHandicap, handicapFor, MAX_BOWLERS } from "../src/en/tools/bowling-handicap/calc.js";

// USBC "Handicap Facts" fact sheet, Base 200 tables (checked against the PDF, 2026-12-06)
const TEAM_A = [[120, 64, 72, 80], [115, 68, 76, 85], [95, 84, 94, 105], [142, 46, 52, 58], [135, 52, 58, 65]];
const TEAM_B = [[150, 40, 45, 50], [167, 26, 29, 33], [185, 12, 13, 15], [140, 48, 54, 60], [188, 9, 10, 12]];

test("USBC table, basis 200: every individual handicap at 80/90/100% matches the PDF", () => {
  for (const [avg, h80, h90, h100] of [...TEAM_A, ...TEAM_B]) {
    assert.equal(handicapFor(avg, 200, 80), h80, `avg ${avg} @80`);
    assert.equal(handicapFor(avg, 200, 90), h90, `avg ${avg} @90`);
    assert.equal(handicapFor(avg, 200, 100), h100, `avg ${avg} @100`);
  }
});
test("USBC table team totals: A 607 -> 314/352/393 (921/959/1000), B 830 -> 135/151/170 (965/981/1000)", () => {
  const expA = { 80: [314, 921], 90: [352, 959], 100: [393, 1000] };
  const expB = { 80: [135, 965], 90: [151, 981], 100: [170, 1000] };
  for (const pct of [80, 90, 100]) {
    const a = bowlingHandicap({ basis: 200, pct, bowlers: TEAM_A.map(([average]) => ({ average })) });
    assert.equal(a.team.average, 607);
    assert.deepEqual([a.team.handicap, a.team.withHandicap], expA[pct]);
    const b = bowlingHandicap({ basis: 200, pct, bowlers: TEAM_B.map(([average]) => ({ average })) });
    assert.equal(b.team.average, 830);
    assert.deepEqual([b.team.handicap, b.team.withHandicap], expB[pct]);
  }
});
test("page examples: 200/90%/167 -> 29; 220/90%/165 -> 49", () => {
  assert.equal(handicapFor(167, 200, 90), 29);
  assert.equal(handicapFor(165, 220, 90), 49);
});
test("average at or above basis -> 0; just below -> floors", () => {
  assert.equal(handicapFor(200, 200, 90), 0);
  assert.equal(handicapFor(231, 200, 90), 0);
  assert.equal(handicapFor(199, 200, 90), 0); // 0.9 -> 0
  assert.equal(handicapFor(199, 200, 100), 1);
  assert.equal(handicapFor(0, 200, 100), 200);
  assert.equal(handicapFor(0, 220, 90), 198);
});
test("average with a fraction is dropped first: 167.9 -> 167 -> 29 (not 28.8->28)", () => {
  assert.equal(handicapFor(167.9, 200, 90), 29);
  const r = bowlingHandicap({ basis: 200, pct: 90, bowlers: [{ average: 167.9 }] });
  assert.equal(r.bowlers[0].average, 167);
  assert.equal(r.bowlers[0].withHandicap, 196);
  assert.equal(handicapFor(199.99, 200, 100), 1);
});
test("float safety: 0.8 and 0.9 multiples that sit exactly on an integer are not lost", () => {
  for (let avg = 0; avg <= 200; avg++) {
    for (const pct of [80, 90, 100, 75, 95]) {
      const exact = Math.floor(((200 - avg) * pct) / 100);
      assert.equal(handicapFor(avg, 200, pct), exact, `${avg} @${pct}`);
    }
  }
});
test("blank rows skipped, names defaulted, max 5 bowlers used", () => {
  const r = bowlingHandicap({ basis: 200, pct: 90, bowlers: [{ name: " Ann ", average: 150 }, { average: "" }, { average: 140 }, { average: 130 }, { average: 120 }, { average: 110 }] });
  assert.equal(MAX_BOWLERS, 5);
  assert.equal(r.count, 4);
  assert.equal(r.bowlers[0].name, "Ann");
  assert.equal(r.bowlers[1].name, "Bowler 3"); // fixed: keeps the input row number even when row 2 is blank
});
test("invalid: no bowlers, bad basis, bad percentage, average out of range", () => {
  const b = [{ average: 150 }];
  assert.equal(bowlingHandicap({ basis: 200, pct: 90, bowlers: [] }).ok, false);
  assert.equal(bowlingHandicap({ basis: 200, pct: 90, bowlers: [{ average: "" }] }).ok, false);
  assert.equal(bowlingHandicap({ basis: "", pct: 90, bowlers: b }).ok, false);
  assert.equal(bowlingHandicap({ basis: 0, pct: 90, bowlers: b }).ok, false);
  assert.equal(bowlingHandicap({ basis: 301, pct: 90, bowlers: b }).ok, false);
  assert.equal(bowlingHandicap({ basis: 200, pct: 0, bowlers: b }).ok, false);
  assert.equal(bowlingHandicap({ basis: 200, pct: 101, bowlers: b }).ok, false);
  assert.equal(bowlingHandicap({ basis: 200, pct: 90, bowlers: [{ average: 301 }] }).ok, false);
  assert.equal(bowlingHandicap({ basis: 200, pct: 90, bowlers: [{ average: -1 }] }).ok, false);
  assert.equal(bowlingHandicap({ basis: 200, pct: 90, bowlers: [{ average: 300 }] }).ok, true);
  assert.equal(bowlingHandicap({ basis: 300, pct: 100, bowlers: [{ average: 0 }] }).bowlers[0].handicap, 300);
});

test("Other の割合 95%：基準220・平均155 → 61ピン", () => {
  assert.equal(bowlingHandicap({ basis: 220, pct: 95, bowlers: [{ average: 155 }] }).bowlers[0].handicap, 61);
});
