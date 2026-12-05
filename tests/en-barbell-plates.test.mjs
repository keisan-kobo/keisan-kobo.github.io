import test from "node:test";
import assert from "node:assert/strict";
import { plateLoad, PLATE_SETS, BAR_PRESETS } from "../src/en/tools/barbell-plates/calc.js";

const unlimited = (unit) => PLATE_SETS[unit].map((w) => ({ w }));
const sum = (l) => l.perSidePlates.reduce((s, x) => s + x.w * x.n, 0);

test("presets: lb 45/35, kg 20/15", () => {
  assert.deepEqual(BAR_PRESETS.lb, [45, 35]);
  assert.deepEqual(BAR_PRESETS.kg, [20, 15]);
});
test("225 lb, 45 lb bar: (225-45)/2 = 90 per side = 2 x 45", () => {
  const r = plateLoad({ target: 225, bar: 45, plates: unlimited("lb") });
  assert.ok(r.ok && r.exact);
  assert.equal(r.perSide, 90);
  assert.deepEqual(r.perSidePlates, [{ w: 45, n: 2 }]);
  assert.equal(r.total, 225);
});
test("135 lb = one 45 per side; 100 lb: 27.5 per side = 25 + 2.5; target = bar -> empty bar", () => {
  assert.deepEqual(plateLoad({ target: 135, bar: 45, plates: unlimited("lb") }).perSidePlates, [{ w: 45, n: 1 }]);
  const r = plateLoad({ target: 100, bar: 45, plates: unlimited("lb") });
  assert.deepEqual(r.perSidePlates, [{ w: 25, n: 1 }, { w: 2.5, n: 1 }]);
  const e = plateLoad({ target: 45, bar: 45, plates: unlimited("lb") });
  assert.ok(e.exact);
  assert.equal(e.platesPerSide, 0);
});
test("kg: 100 kg, 20 kg bar -> 40 per side in 2 plates; 102.5 -> 41.25 in 3 plates; 22.5 -> one 1.25", () => {
  const a = plateLoad({ target: 100, bar: 20, plates: unlimited("kg") });
  assert.equal(a.platesPerSide, 2); assert.equal(sum(a), 40);
  const b = plateLoad({ target: 102.5, bar: 20, plates: unlimited("kg") });
  assert.equal(b.platesPerSide, 3); assert.equal(sum(b), 41.25);
  assert.deepEqual(plateLoad({ target: 22.5, bar: 20, plates: unlimited("kg") }).perSidePlates, [{ w: 1.25, n: 1 }]);
});
test("unlimited stock: every 2.5 lb / 1.25 kg step is reachable and never uses more plates than greedy", () => {
  for (const [unit, bar, step] of [["lb", 45, 2.5], ["kg", 20, 1.25]]) {
    for (let ps = 0; ps <= 300; ps += step) {
      const r = plateLoad({ target: bar + 2 * ps, bar, plates: unlimited(unit) });
      assert.ok(r.ok && r.exact, `${unit} ${ps}`);
      assert.equal(sum(r), ps);
      let rem = ps, g = 0;
      for (const w of PLATE_SETS[unit]) while (rem + 1e-9 >= w) { rem -= w; g++; }
      assert.ok(r.platesPerSide <= g, `${unit} ${ps}: ${r.platesPerSide} > greedy ${g}`);
    }
  }
});
test("lb set: 60 per side is 35 + 25 (2 plates); plain largest-first would use 45+10+5 (3)", () => {
  const r = plateLoad({ target: 165, bar: 45, plates: unlimited("lb") });
  assert.equal(r.platesPerSide, 2);
  assert.deepEqual(r.perSidePlates, [{ w: 35, n: 1 }, { w: 25, n: 1 }]);
});
test("limited stock: only 4 x 25 and 2 x 10 owned; 225 lb unreachable, just under = 165, nothing over", () => {
  const r = plateLoad({ target: 225, bar: 45, plates: [{ w: 25, count: 4 }, { w: 10, count: 2 }] });
  assert.equal(r.exact, false);
  assert.equal(r.below.total, 165);
  assert.equal(r.below.platesPerSide, 3);
  assert.equal(r.above, null);
});
test("limited stock: odd count loses a plate (3 x 45 = 1 pair); below and above both reported", () => {
  const r = plateLoad({ target: 225, bar: 45, plates: [{ w: 45, count: 3 }] });
  assert.equal(r.exact, false);
  assert.equal(r.below.total, 135);
  assert.equal(r.above, null);
});
test("limited stock: 4 x 45 (2 per side) and 2 x 10; 52.5 per side -> reachable 0,10,45,55,90,100 -> under 45, over 55", () => {
  const q = plateLoad({ target: 150, bar: 45, plates: [{ w: 45, count: 4 }, { w: 10, count: 2 }] });
  assert.equal(q.exact, false);
  assert.equal(q.below.perSide, 45);
  assert.equal(q.above.perSide, 55);
  assert.equal(q.above.total, 155);
});
test("limited stock: exact hit uses the fewest plates available (70 per side = 45 + 25)", () => {
  const r = plateLoad({ target: 185, bar: 45, plates: [{ w: 45, count: 2 }, { w: 25, count: 2 }, { w: 10, count: 8 }] });
  assert.ok(r.exact);
  assert.equal(r.platesPerSide, 2);
});
test("count 1, 0, blank and null: single plates are dropped, blank/null mean unlimited", () => {
  assert.equal(plateLoad({ target: 135, bar: 45, plates: [{ w: 45, count: 1 }] }).exact, false);
  assert.equal(plateLoad({ target: 135, bar: 45, plates: [{ w: 45, count: 0 }] }).exact, false);
  assert.ok(plateLoad({ target: 135, bar: 45, plates: [{ w: 45, count: "" }] }).exact);
  assert.ok(plateLoad({ target: 135, bar: 45, plates: [{ w: 45, count: null }] }).exact);
});
test("no plates at all: just the bar is offered as 'under'", () => {
  const r = plateLoad({ target: 100, bar: 45, plates: [] });
  assert.equal(r.exact, false);
  assert.equal(r.below.total, 45);
  assert.equal(r.above, null);
});
test("invalid input: target below bar, zero/blank target, blank bar, negative count, target too large", () => {
  const pl = unlimited("lb");
  assert.equal(plateLoad({ target: 40, bar: 45, plates: pl }).ok, false);
  assert.equal(plateLoad({ target: 0, bar: 45, plates: pl }).ok, false);
  assert.equal(plateLoad({ target: "", bar: 45, plates: pl }).ok, false);
  assert.equal(plateLoad({ target: 100, bar: "", plates: pl }).ok, false);
  assert.equal(plateLoad({ target: 100, bar: -1, plates: pl }).ok, false);
  assert.equal(plateLoad({ target: 100, bar: 45, plates: [{ w: 45, count: -2 }] }).ok, false);
  assert.equal(plateLoad({ target: 3001, bar: 45, plates: pl }).ok, false);
  assert.ok(plateLoad({ target: 3000, bar: 45, plates: pl }).ok);
});
test("bar of 0 is allowed; fractional target that no plate can make is reported as not exact", () => {
  assert.ok(plateLoad({ target: 50, bar: 0, plates: unlimited("lb") }).exact); // 25 per side
  const r = plateLoad({ target: 100.1, bar: 45, plates: unlimited("lb") });
  assert.equal(r.exact, false);
  assert.equal(r.below.total, 100);
  assert.equal(r.above.total, 105);
});
