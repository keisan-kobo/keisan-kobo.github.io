import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nanmai, roundPhotos, minutesText, monthsText, VIDEO, PHOTO, cardShop } from "../src/tools/shashin-nanmai/calc.js";

const base = { gb: 128, usedGb: 0, photoMb: 3, videoMb: 157.5, photos: 200, minutes: 10 };

test("手計算：128GB・3MB・フルHD・月200枚と10分", () => {
  const r = nanmai(base);
  assert.equal(r.photos, 38400);
  assert.equal(minutesText(r.minutes), "約12.1時間"); // 115200÷157.5＝731.4分
  assert.equal(r.monthMb, 2175);
  assert.equal(monthsText(r.months), "約4年4か月"); // 52.97か月
});

test("キオクシアの表（枚数・分）と3%以内で合う", () => {
  for (const [gb, n] of [[64, 19020], [128, 38050], [256, 76100], [512, 152210]]) assert.ok(Math.abs(nanmai({ ...base, gb }).photos / n - 1) < 0.03);
  for (const [k, min] of [["hd", 1310], ["fhd", 740], ["4k", 157]]) assert.ok(Math.abs(nanmai({ ...base, videoMb: VIDEO[k] }).minutes / min - 1) < 0.03, k);
  assert.deepEqual(VIDEO, { hd: 90, fhd: 157.5, "4k": 750 });
  assert.ok(PHOTO.heif >= 25 / 12 && PHOTO.heif <= 25 / 10);
});

test("もう使っている量と、空きがないとき", () => {
  assert.equal(nanmai({ ...base, usedGb: 85.2 }).photos, 10000);
  assert.equal(nanmai({ ...base, usedGb: 115.2 }).full, true);
  assert.equal(nanmai({ ...base, usedGb: 200 }).photos, 0);
  assert.equal(nanmai({ ...base, usedGb: 50, usable: 100 }).photos, 26000); // スマホ本体（FAQ の例）
});

test("撮る量が0なら、一杯になるまでは出さない", () => assert.equal(nanmai({ ...base, photos: 0, minutes: 0 }).months, null));

test("書き方", () => {
  assert.deepEqual([38479, 1239, 99].map(roundPhotos), [38400, 1230, 99]);
  assert.deepEqual([59.9, 60, 153.6, 7000].map(minutesText), ["約59分", "約1時間", "約2.5時間", "約116時間"]);
  assert.deepEqual([0.5, 1, 12, 13.9, 359, 360].map(monthsText), ["1か月たたずに", "約1か月", "約1年", "約1年1か月", "約29年11か月", "30年以上"]);
});

test("おかしな値", () => {
  for (const x of [{ gb: 0 }, { gb: NaN }, { usedGb: -1 }, { usable: 0 }, { usable: 101 }, { photoMb: 0 }, { videoMb: NaN }, { photos: -1 }, { minutes: NaN }]) assert.equal(nanmai({ ...base, ...x }).valid, false);
});

test("早見表・冒頭・FAQ の数字が計算と同じ", () => {
  const read = (f) => readFileSync(new URL("../src/tools/shashin-nanmai/" + f, import.meta.url), "utf8");
  const body = read("body.html");
  const cells = (id) => [...body.match(new RegExp(`id="${id}"[\\s\\S]*?</table>`))[0].matchAll(/<tr><td>.*?<\/tr>/g)].map((m) => [...m[0].matchAll(/class="num">([\d.,]+)/g)].map((c) => Number(c[1].replace(/,/g, ""))));
  const caps = [64, 128, 256, 512, 1000];
  assert.deepEqual(cells("hayami-table"), [2.5, 3, 5, 10, 25, 75].map((photoMb) => caps.map((gb) => roundPhotos(nanmai({ ...base, gb, photoMb }).photos))));
  assert.deepEqual(cells("video-table"), [90, 157.5, 750].map((videoMb) => caps.map((gb) => Math.floor((nanmai({ ...base, gb, videoMb }).minutes / 60) * 10 + 1e-6) / 10)));
  const m = JSON.parse(read("meta.json"));
  for (const t of [m.lead, m.description]) assert.ok(t.includes("約38,400枚") && t.includes("約12時間"));
  const tb = (photoMb) => nanmai({ ...base, gb: 1000, photoMb }).photos;
  assert.deepEqual([tb(3), tb(5), tb(25)], [300000, 180000, 36000]);
  assert.equal(Math.floor(nanmai({ ...base, gb: 1000 }).minutes / 60), 95);
  // 枚数から要る容量：写真だけの大きさ（GB）＝ 枚数 × MB ÷ 1000
  assert.deepEqual(cells("maisuu-table"), [100, 500, 1000, 5000, 10000].map((n) => [2.5, 3, 5, 10, 25].map((mb) => (n * mb) / 1000)));
  const erabu = [...body.match(/id="erabu-table"[\s\S]*?<\/table>/)[0].matchAll(/<tr><td>([\d.]+)GBまで<\/td><td class="num">(\d+)(GB|TB)/g)];
  assert.deepEqual(erabu.map((x) => [Number(x[1]), x[2] * (x[3] === "TB" ? 1000 : 1)]), caps.map((gb) => [Math.round(nanmai({ ...base, gb }).freeMb) / 1000, gb]));
  // 表の下の例：入る・入らない
  const fits = (gb, photoMb, n) => nanmai({ ...base, gb, photoMb }).photos >= n;
  assert.deepEqual([fits(64, 5, 10000), fits(128, 25, 5000), fits(256, 25, 5000)], [true, false, true]);
  // 写真1枚・1,000枚の答え
  for (const t of [m.lead, m.description]) assert.ok(t.includes("写真1枚は約3MB") && t.includes("1,000枚で約3GB"));
  assert.ok(m.lead.includes(`約${PHOTO.jpeg10 / 1000}GB`));
});

test("カードの1行：選んだ容量の物を出し、無い容量では出さない。ビルドの1行は初めの数字と同じ", () => {
  assert.deepEqual(cardShop(256).links.map((l) => l.q), ["SDカード 256GB", "microSD 256GB"]);
  assert.equal(cardShop(1000).links[0].label, "SDカード 1TB");
  for (const gb of [0, 100, 2000]) assert.equal(cardShop(gb), null);
  assert.deepEqual(JSON.parse(readFileSync(new URL("../src/tools/shashin-nanmai/meta.json", import.meta.url), "utf8")).amazonNear, cardShop(base.gb));
});
