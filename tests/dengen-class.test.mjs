// 2026-12-25 の突き合わせで見つかった直し：電源のクラスと、空欄の断り
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { powerNear, powerPick } from "../public/assets/near.js";
import * as teiden from "../src/tools/teiden-sonae/calc.js";
import * as portable from "../src/tools/portable-power-capacity/calc.js";
import * as en from "../src/en/tools/power-station-runtime/calc.js";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

for (const [name, m] of [["teiden-sonae", teiden], ["portable-power-capacity", portable]]) {
  test(`${name}：必要な量より小さいクラスを答えない（1,024／1,025／1,100Wh）`, () => {
    assert.equal(m.sizeText(1024), "1,000Wh クラス（表示の容量が 1,024Wh 以上の機種）");
    assert.equal(m.sizeText(1025), "2,000Wh クラス（大型）（表示の容量が 1,025Wh 以上の機種）");
    assert.equal(m.sizeText(1100), "2,000Wh クラス（大型）（表示の容量が 1,100Wh 以上の機種）");
    assert.match(m.sizeText(2048), /^2,000Wh クラス/);
    assert.match(m.sizeText(2049), /超える.*（合わせて 2,049Wh 以上）/);
    assert.match(m.sizeText(819.2 / 0.8), /^1,000Wh/); // 計算の誤差で境目を越えない
    assert.equal(m.sizeText(0), "");
    assert.equal(m.sizeText(NaN), "");
  });
  test(`${name}：W か時間のどちらかだけが空欄の行を数える`, () => {
    const full = { w: 15, hours: 2 };
    assert.equal(m.halfBlank([full, { w: 1200, hours: NaN }]), 1);
    assert.equal(m.halfBlank([full, { w: NaN, hours: 0.5 }, { w: 1200, hours: NaN }]), 2);
    assert.equal(m.halfBlank([full, { w: NaN, hours: NaN }]), 0); // 足しただけの行
    assert.equal(m.halfBlank([{ w: 0, hours: 0 }]), 0);
    assert.match(src(`tools/${name}/ui.js`), /その家電は入っていません/);
  });
}

test("買う物の1行も同じ境目。要る容量を文に入れる", () => {
  const q = (wh) => powerNear(wh).links[0].q;
  assert.equal(q(1024), "ポータブル電源 1000Wh");
  assert.equal(q(1025), "ポータブル電源 2000Wh");
  assert.equal(q(1100), "ポータブル電源 2000Wh");
  assert.equal(q(2048), "ポータブル電源 2000Wh");
  assert.equal(q(2049), "ポータブル電源 拡張バッテリー");
  assert.equal(powerPick(1100, 555).near.text, "容量1,100Wh以上・定格出力555W以上の機種を探すなら：");
});

test("英語：同じ境目と、空欄の行", () => {
  assert.equal(en.sizeText(1024), "About 1,000 Wh class. Look for 1,024 Wh or more on the label");
  assert.match(en.sizeText(1025), /^About 2,000 Wh class.*1,025 Wh/);
  assert.match(en.sizeText(1100), /^About 2,000 Wh class/);
  assert.match(en.sizeText(2049), /^Over 2,000 Wh.*2,049 Wh or more in total/);
  assert.equal(en.sizeText(0), "");
  assert.equal(en.halfBlank([{ w: 60, hours: NaN }, { w: 60, hours: 1 }, { w: NaN, hours: NaN }]), 1);
});

test("年利が空欄なら、0%で計算していると断る（4ページ同じ文）", () => {
  for (const s of ["loan-kansai", "loan-hensai", "shougakukin-hensai", "shougakukin-kuriage"]) assert.match(src(`tools/${s}/ui.js`), /v\("rate"\) === "" \? "<p><strong>年利が空欄なので、0%で計算しています。/);
});
