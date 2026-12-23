import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rokuga, spanText, gbPerHour, PRESETS, TPLINK_128, USABLE_DRIVE } from "../src/tools/rokuga-nissuu/calc.js";

const base = { gb: 128, mbps: 10, hours: 24, cams: 1 };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);

test("手計算：128GB・10Mbps は1時間4.5GBで25.6時間", () => {
  near(gbPerHour(10), 4.5);
  near(rokuga(base).totalHours, 25.6);
  near(rokuga({ ...base, cams: 2 }).totalHours, 12.8);
});

test("TP-Link の表（24時間録画の時間）と全部一致する", () => {
  const table = { "8mp": [24, 48, 96, 192, 384], "5mp": [36, 72, 144, 288, 576], "4mp": [48, 96, 192, 384, 768], "3mp": [64, 128, 256, 512, 1024], "2mp": [96, 192, 384, 768, 1536] };
  for (const [k, v] of Object.entries(table)) {
    assert.equal(TPLINK_128[k], v[2]);
    [32, 64, 128, 256, 512].forEach((gb, i) => near(rokuga({ ...base, gb, mbps: PRESETS[k].mbps }).totalHours, v[i]));
  }
});

test("ほかのメーカーの表と1割以内で合う（本文に書いた使える割合の幅も）", () => {
  // i-PRO：128GB の時間（kbps → 時間）、キオクシア：128GB の分（Mbps → 分）
  const share = [];
  for (const [kbps, h] of [[128, 2074.7], [1024, 257.0], [2048, 127.2], [4096, 62.3], [10240, 23.3], [12288, 19.0]]) {
    const x = rokuga({ ...base, mbps: kbps / 1000 }).totalHours / h;
    assert.ok(x > 0.94 && x < 1.11, `${kbps}: ${x}`);
    share.push(Math.round((h * gbPerHour(kbps / 1000) * 100) / 128));
  }
  assert.deepEqual([Math.min(...share), Math.max(...share)], [82, 93]);
  for (const [mbps, min] of [[12, 1310], [21, 740], [100, 157]]) {
    const x = (rokuga({ ...base, mbps }).totalHours * 60) / min;
    assert.ok(x > 0.94 && x <= 1, `${mbps}: ${x}`);
  }
});

test("Honda の公式の時間（32GB）と合い、長く出しすぎない", () => {
  for (const [mbps, cams, min] of [[10, 1, 360], [10, 2, 180], [5.2, 1, 700], [5.2, 2, 350]]) {
    const x = (rokuga({ gb: 32, mbps, cams, hours: 1, usable: USABLE_DRIVE }).totalHours * 60) / min;
    assert.ok(x > 0.98 && x < 1.002, `${mbps}×${cams}: ${x}`);
  }
});

test("必要な容量の逆算と、カードの境目", () => {
  const p = { ...base, mbps: PRESETS["2mp"].mbps };
  const r = rokuga({ ...p, wantDays: 16 });
  near(r.need, 128);
  assert.equal(r.card, 128);
  assert.equal(rokuga({ ...p, wantDays: 16.1 }).card, 256);
  assert.equal(rokuga({ ...p, wantDays: 65 }).card, null);
  assert.equal(rokuga({ ...p, wantDays: "" }).need, null);
  assert.equal(rokuga({ ...p, wantDays: 0 }).wantBad, true);
});

test("書き方：2日未満は時間、切り捨て", () => {
  assert.equal(spanText(384, 24), "約16日分");
  assert.equal(spanText(256, 24), "約10.6日分");
  assert.equal(spanText(25.6, 24), "約25.6時間分");
  assert.equal(spanText(384, 3), "約128日分");
  assert.equal(spanText(25.6, 1), "約25.6日分");
});

test("おかしな値", () => {
  for (const x of [{ mbps: 0 }, { mbps: NaN }, { hours: 25 }, { hours: 0 }, { cams: 1.5 }, { cams: 0 }, { usable: 101 }, { usable: 0 }, { gb: NaN }]) assert.equal(rokuga({ ...base, ...x }).valid, false);
});

test("早見表・冒頭・説明文の数字が計算と同じ", () => {
  const read = (f) => readFileSync(new URL("../src/tools/rokuga-nissuu/" + f, import.meta.url), "utf8");
  const body = read("body.html");
  const f1 = (n) => Math.floor(n * 10 + 1e-6) / 10;
  const cells = (id) => [...body.match(new RegExp(`id="${id}"[\\s\\S]*?</table>`))[0].matchAll(/<tr><td>.*?<\/tr>/g)].map((m) => [...m[0].matchAll(/class="num">([\d.]+)/g)].map((c) => Number(c[1])));
  const cards = [32, 64, 128, 256, 512];
  assert.deepEqual(cells("hayami-table"), ["2mp", "3mp", "4mp", "5mp", "8mp"].map((k) => cards.map((gb) => f1(rokuga({ ...base, gb, mbps: PRESETS[k].mbps }).days))));
  assert.deepEqual(cells("dr-table"), [[10, 1], [10, 2], [5.2, 1], [5.2, 2]].map(([mbps, cams]) => cards.map((gb) => f1(rokuga({ ...base, gb, mbps, cams, usable: USABLE_DRIVE }).totalHours))));
  const m = JSON.parse(read("meta.json"));
  for (const t of [m.lead, m.description]) for (const s of [/フルHD(で)?約16日分/, /3MP(で)?約10日分/, /4K(で)?約4日分/, /約24時間分/]) assert.match(t, s);
});
