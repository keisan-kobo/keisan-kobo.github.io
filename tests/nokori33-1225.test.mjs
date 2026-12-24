// 残り33ページの点検の直し（2026-12-25）
import test from "node:test";
import assert from "node:assert/strict";
import { original, discounted, INVERSE } from "../src/tools/waribiki/calc.js";

test("割引の逆算：出した元の価格を割り引くと、割引後の価格に戻る", () => {
  assert.equal(original({ after: 1000, value: 30, mode: INVERSE.floor }).price, 1429); // 1428.57…
  assert.equal(original({ after: 1000, value: 30, mode: INVERSE.ceil }).price, 1428);
  for (const mode of ["floor", "round", "ceil"])
    for (const value of [5, 10, 15, 30, 33, 50, 70])
      for (let after = 100; after <= 9999; after++) {
        const { price } = original({ after, value, mode: INVERSE[mode] });
        assert.equal(discounted({ price, value, mode }).after, after, `${mode} ${value}% ${after}`);
      }
});

test("答えの下のシート案内：答えが出ていないときは隠し、出たら見せる", async () => {
  const { live } = await import("../public/assets/common.js");
  const main = { textContent: "" };
  const near = { hidden: false };
  const before = globalThis.document;
  globalThis.document = Object.assign(new EventTarget(), { getElementById: (id) => ({ "r-main": main, "booth-near": near })[id] ?? null });
  try {
    const form = new EventTarget();
    for (const [text, hidden] of [["—", true], ["品名・予定価格・使う年数の目安を入れてください。", true], ["1,250円", false], ["0", false]]) {
      live(form, () => (main.textContent = text));
      assert.equal(near.hidden, hidden, text);
    }
  } finally {
    globalThis.document = before;
  }
});

test("英語の答えの下のシート案内：主な答えの欄が r-main・r-mile・r-month のどれでも、出ていないときは隠す", async () => {
  const { live } = await import("../public/assets/common.js");
  const before = globalThis.document;
  try {
    for (const id of ["r-main", "r-mile", "r-month"]) {
      const answer = { textContent: "" };
      const near = { hidden: false };
      globalThis.document = Object.assign(new EventTarget(), { getElementById: (x) => ({ [id]: answer, "sheet-near": near })[x] ?? null });
      for (const [text, hidden] of [["—", true], ["$0.05", false], ["0", false]]) {
        live(new EventTarget(), () => (answer.textContent = text));
        assert.equal(near.hidden, hidden, `${id} ${text}`);
      }
    }
  } finally {
    globalThis.document = before;
  }
});

test("英語の答えの下のシート案内：14ページにあり、公開ページで1つだけ出る", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const dir = new URL("../src/en/tools/", import.meta.url);
  const slugs = readdirSync(dir).filter((s) => JSON.parse(readFileSync(new URL(`${s}/meta.json`, dir), "utf8")).gumroadNear);
  assert.equal(slugs.length, 14);
  for (const s of slugs) {
    const body = readFileSync(new URL(`${s}/body.html`, dir), "utf8");
    assert.ok(body.indexOf("<!-- GUMROAD_NEAR -->") > body.lastIndexOf('class="result"'), `${s}：答えの下に置く`);
    assert.match(body, /id="r-(main|mile|month)"/, s);
  }
});
