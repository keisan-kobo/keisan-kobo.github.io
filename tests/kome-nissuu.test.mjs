import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { rice, roundTo, AVERAGE_G, AVERAGE_STAPLE_G, GOU_G } from "../src/tools/kome-nissuu/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/kome-nissuu/" + f, import.meta.url), "utf8");
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const s1 = (n) => roundTo(n, 1).toFixed(1);

test("公的資料の値：令和7年度（概算）142.6g・主食用137.5g、1合は精白米150g・無洗米160g", () => {
  assert.equal(AVERAGE_G, 142.6);
  assert.equal(AVERAGE_STAPLE_G, 137.5);
  assert.deepEqual(GOU_G, { seihaku: 150, musenmai: 160 });
});

test("手計算：5kg・2人・全国平均（初期値）", () => {
  const r = rice({ amount: 5, people: 2 });
  assert.equal(r.valid, true);
  close(r.days, 5000 / 285.2);
  assert.equal(s1(r.days), "17.5");
  assert.equal(s1(r.monthKg), "8.6"); // 8.556
  assert.equal(s1(r.riceGou), "33.3");
  assert.equal(s1(rice({ amount: 5, people: 2, kind: "musenmai" }).riceGou), "31.3"); // 31.25
});

test("手計算：自分で決める（150g×3回÷2.2＝204.5g）", () => {
  const r = rice({ amount: 5, people: 1, mode: "own", bowlG: 150, times: 3, ratio: 2.2 });
  close(r.personG, 450 / 2.2);
  assert.equal(s1(r.personG), "204.5");
  assert.equal(s1(r.days), "24.4");
});

test("合で入れる：10合＝精白米1.5kg・無洗米1.6kg。日数は重さで決まる", () => {
  close(rice({ amount: 10, unit: "gou", people: 1 }).riceG, 1500);
  close(rice({ amount: 10, unit: "gou", people: 1, kind: "musenmai" }).riceG, 1600);
  close(rice({ amount: 10, unit: "gou", people: 1 }).days, rice({ amount: 1.5, people: 1 }).days);
});

test("入力チェック", () => {
  const ok = { amount: 5, people: 2, mode: "own", bowlG: 150, times: 3, ratio: 2.2 };
  assert.equal(rice(ok).valid, true);
  for (const bad of [{ amount: "" }, { amount: 0 }, { amount: 101 }, { amount: 700, unit: "gou" }, { people: 0 }, { people: 1.5 }, { people: 21 }, { people: "" }, { bowlG: 49 }, { bowlG: 501 }, { bowlG: "" }, { times: 0 }, { times: 7 }, { times: 2.5 }, { ratio: 3 }, { kind: "genmai" }, { unit: "g" }, { mode: "x" }])
    assert.equal(rice({ ...ok, ...bad }).valid, false, JSON.stringify(bad));
  assert.equal(rice({ amount: 5, people: 2, bowlG: "" }).valid, true); // 全国平均のときはご飯の量を見ない
});

test("早見表（静的HTML）がツールの計算と一致する", () => {
  const html = read("body.html");
  const cells = (row) => [...row.matchAll(/<td class="num">([\d.]+)(日|kg)<\/td>/g)].map((m) => m[1]);
  const rows = [...html.matchAll(/<tr data-kg="(\d+)"><td>(\d+)kg<\/td>(.*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]), ["2", "5", "10"]);
  for (const [, kg, label, rest] of rows) {
    assert.equal(kg, label);
    assert.deepEqual(cells(rest), [1, 2, 3, 4].map((people) => s1(rice({ amount: Number(kg), people }).days)));
  }
  const month = html.match(/<tr data-month="30">(.*?)<\/tr>/)[1];
  assert.deepEqual(cells(month), [1, 2, 3, 4].map((people) => s1(rice({ amount: 5, people }).monthKg)));
  const own = [...html.matchAll(/<tr data-ratio="([\d.]+)"><td>米の([\d.]+)倍<\/td>(.*?)<\/tr>/g)];
  assert.equal(own.length, 2);
  for (const [, ratio, label, rest] of own) {
    assert.equal(ratio, label);
    assert.deepEqual(cells(rest), [1, 2, 3, 4].map((people) => s1(rice({ amount: 5, people, mode: "own", bowlG: 150, times: 3, ratio: Number(ratio) }).days)));
  }
});

test("冒頭の答え・説明文・FAQ の数字がツールの計算と一致する", () => {
  const m = JSON.parse(read("meta.json"));
  const d = (amount, people, o = {}) => rice({ amount, people, ...o }).days;
  assert.ok(m.lead.includes(`1人1日 約${roundTo(AVERAGE_G)}g`));
  assert.ok(m.lead.includes(`1人で約${roundTo(d(5, 1))}日、2人で約${s1(d(5, 2))}日、4人で約${s1(d(5, 4))}日`));
  assert.ok(m.lead.includes(`2人で約${roundTo(d(5, 2, { mode: "own", bowlG: 150, times: 3 }))}日`));
  assert.ok(m.description.includes(`1人で約${roundTo(d(5, 1))}日、2人で約${s1(d(5, 2))}日`) && m.description.includes(`${AVERAGE_G}g`));
  const faq = (w) => m.faq.find((x) => x.q.includes(w)).a;
  assert.ok(faq("何合").includes(`約${s1(5000 / 150)}合`) && faq("何合").includes(`約${s1(5000 / 160)}合`));
  assert.ok(faq("10kg").includes(`1人で約${s1(d(10, 1))}日、2人で約${s1(d(10, 2))}日、4人で約${s1(d(10, 4))}日`));
  assert.ok(faq("全国平均").includes(`${AVERAGE_G}g`) && faq("全国平均").includes(`${AVERAGE_STAPLE_G}g`));
  assert.ok(read("body.html").includes(`全国平均（1人1日 ${AVERAGE_G}g）`));
});
