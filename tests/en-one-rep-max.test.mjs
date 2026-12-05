import test from "node:test";
import assert from "node:assert/strict";
import { oneRepMax, epley, brzycki, lombardi, roundTo, PERCENTS, MAX_REPS } from "../src/en/tools/one-rep-max/calc.js";

const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("100 x 5: Epley 116.667, Brzycki 112.5, Lombardi 117.462, average 115.543", () => {
  const r = oneRepMax({ weight: 100, reps: 5 });
  assert.ok(r.ok);
  close(r.epley, 100 * (1 + 5 / 30));
  close(r.brzycki, 100 * 36 / 32);
  close(r.lombardi, 117.4619); // 5^0.1 = 1.174619
  close(r.average, (116.6667 + 112.5 + 117.4619) / 3);
  close(r.low, 112.5);
  close(r.high, 117.4619);
});
test("1 rep: all formulas return the lifted weight, table is a straight percent of it", () => {
  const r = oneRepMax({ weight: 315, reps: 1 });
  close(r.epley, 315); close(r.brzycki, 315); close(r.lombardi, 315); close(r.average, 315);
  close(r.table[0].load, 315);
  close(r.table.find((x) => x.pct === 50).load, 157.5);
  close(r.table.find((x) => x.pct === 80).load, 252);
});
test("10 reps: Epley = Brzycki = 133.33 (100 lb); Lombardi 125.89", () => {
  close(epley(100, 10), 133.3333); close(brzycki(100, 10), 133.3333); close(lombardi(100, 10), 125.8925);
});
test("12 reps is accepted (Epley 140, Brzycki 144, Lombardi 128.21); 13 and 0 and 2.5 reps are not", () => {
  const r = oneRepMax({ weight: 100, reps: 12 });
  assert.ok(r.ok);
  close(r.epley, 140); close(r.brzycki, 144); close(r.lombardi, 128.2087);
  assert.equal(MAX_REPS, 12);
  assert.equal(oneRepMax({ weight: 100, reps: 13 }).ok, false);
  assert.equal(oneRepMax({ weight: 100, reps: 0 }).ok, false);
  assert.equal(oneRepMax({ weight: 100, reps: 2.5 }).ok, false);
});
test("invalid or blank weight/reps", () => {
  for (const p of [{}, { weight: "", reps: 5 }, { weight: 100, reps: "" }, { weight: 0, reps: 5 }, { weight: -5, reps: 5 }, { weight: NaN, reps: 5 }, { weight: 100, reps: NaN }, { weight: null, reps: 3 }]) {
    assert.equal(oneRepMax(p).ok, false, JSON.stringify(p));
  }
});
test("kg works the same (unit-agnostic): 100 x 3 -> 110 / 105.882 / 111.612", () => {
  const r = oneRepMax({ weight: 100, reps: 3 });
  close(r.epley, 110); close(r.brzycki, 105.8824); close(r.lombardi, 111.6123);
});
test("table: 11 rows 100..50 percent, rounding to nearest 5 lb or 2.5 kg", () => {
  const r = oneRepMax({ weight: 185, reps: 5 });
  assert.deepEqual(r.table.map((x) => x.pct), PERCENTS);
  close(r.average, 213.754); // matches the worked example in body.html (213.8)
  close(r.table.find((x) => x.pct === 80).load, 171.0034);
  assert.equal(roundTo(213.754, 5), 215);
  assert.equal(roundTo(171.0034, 5), 170);
  assert.equal(roundTo(106.877, 2.5), 107.5);
  assert.equal(roundTo(157.5, 5), 160); // half rounds up
});
test("highReps flag is true only above 10 reps", () => {
  assert.equal(oneRepMax({ weight: 100, reps: 10 }).highReps, false);
  assert.equal(oneRepMax({ weight: 100, reps: 11 }).highReps, true);
});
test("FAQ claims about formula ordering (100 lb): Epley >= Brzycki up to 10 reps; Lombardi > Epley only at 2-5 reps", () => {
  for (let r = 2; r <= 9; r++) assert.ok(epley(100, r) > brzycki(100, r), `r=${r}`);
  assert.ok(brzycki(100, 11) > epley(100, 11));
  for (let r = 2; r <= 5; r++) assert.ok(lombardi(100, r) > epley(100, r), `r=${r}`);
  // at 6 reps Lombardi (119.62) is already BELOW Epley (120.00): meta.json FAQ says "2 to 6 reps"
  assert.ok(lombardi(100, 6) < epley(100, 6));
});
