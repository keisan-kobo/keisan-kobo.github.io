import test from "node:test";
import assert from "node:assert/strict";
import { EXAMPLE_USE, tankDays, tanksSummary, formatDays } from "../src/en/tools/rv-tank-days/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const tanks = {
  fresh: { capacity: 40, perPerson: 8 },
  gray: { capacity: 35, perPerson: 6 },
  black: { capacity: 30, perPerson: 2 },
};

test("example: fresh 36/16 = 2.25 d, gray 31.5/12 = 2.625 d, black 27/4 = 6.75 d; fresh limits", () => {
  const s = tanksSummary({ tanks, usableShare: 0.9, people: 2 });
  assert.equal(s.ok, true);
  close(s.rows[0].days, 2.25);
  close(s.rows[1].days, 2.625);
  close(s.rows[2].days, 6.75);
  close(s.rows[0].usable, 36);
  close(s.rows[0].perDay, 16);
  assert.equal(s.limiting, "fresh");
  close(s.days, 2.25);
});
test("gray tank limits when small: 10 gal x 0.9 / 12 = 0.75 d", () => {
  const s = tanksSummary({ tanks: { ...tanks, gray: { capacity: 10, perPerson: 6 } }, usableShare: 0.9, people: 2 });
  assert.equal(s.limiting, "gray");
  close(s.days, 0.75);
});
test("0 or blank per-person skips a tank; all skipped = not ok", () => {
  const s = tanksSummary({ tanks: { ...tanks, fresh: { capacity: 40, perPerson: 0 } }, usableShare: 0.9, people: 2 });
  assert.equal(s.rows[0].ok, false);
  assert.equal(s.limiting, "gray");
  const s2 = tanksSummary({ tanks: { fresh: { capacity: 40, perPerson: "" }, gray: { capacity: "", perPerson: 6 } }, usableShare: 1, people: 2 });
  assert.equal(s2.ok, false);
});
test("usable share 100% and boundary: 40/16 = 2.5 d; 0, 101% (1.01), blank rejected", () => {
  close(tankDays(40, 1, 2, 8).days, 2.5);
  assert.equal(tankDays(40, 0, 2, 8).ok, false);
  assert.equal(tankDays(40, 1.01, 2, 8).ok, false);
  assert.equal(tankDays(40, "", 2, 8).ok, false);
});
test("invalid people / capacity / rate", () => {
  assert.equal(tankDays(40, 0.9, 0, 8).ok, false);
  assert.equal(tankDays(40, 0.9, "", 8).ok, false);
  assert.equal(tankDays(0, 0.9, 2, 8).ok, false);
  assert.equal(tankDays(-1, 0.9, 2, 8).ok, false);
  assert.equal(tankDays(40, 0.9, 2, -1).ok, false);
  assert.equal(tanksSummary({ tanks, usableShare: 0.9, people: 0 }).ok, false);
});
test("extreme and scaling: 6 people, 1000-gal tank; days scale inversely with people; tie keeps the first tank", () => {
  close(tankDays(1000, 1, 6, 8).days, 1000 / 48);
  close(tankDays(40, 1, 4, 8).days, tankDays(40, 1, 2, 8).days / 2);
  const t = { fresh: { capacity: 10, perPerson: 1 }, gray: { capacity: 10, perPerson: 1 }, black: { capacity: 99, perPerson: 1 } };
  assert.equal(tanksSummary({ tanks: t, usableShare: 1, people: 1 }).limiting, "fresh");
});
test("formatDays and example amounts", () => {
  assert.equal(formatDays(2.25), "2 days 6 h");
  assert.equal(formatDays(2.625), "2 days 15 h");
  assert.equal(formatDays(1), "1 day");
  assert.equal(formatDays(0.5), "12 h");
  assert.equal(formatDays(0), "0 h");
  assert.equal(formatDays(NaN), "—");
  assert.deepEqual(EXAMPLE_USE, { fresh: 8, gray: 6, black: 2 });
});
