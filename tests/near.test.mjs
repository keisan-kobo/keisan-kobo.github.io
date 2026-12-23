import test from "node:test";
import assert from "node:assert/strict";
import { powerNear } from "../public/assets/near.js";
import { sizeClass } from "../src/tools/portable-power-capacity/calc.js";
import { sizeClass as teiden } from "../src/tools/teiden-sonae/calc.js";

test("容量のクラスの言葉が、各ツールの「容量の目安」と同じ区切りで変わる", () => {
  const word = (wh) => powerNear(wh).links[0].q.replace("ポータブル電源 ", "");
  for (const f of [sizeClass, teiden]) {
    const pair = new Map();
    for (let wh = 1; wh <= 3000; wh++) {
      const k = f(wh);
      if (!pair.has(k)) pair.set(k, word(wh));
      assert.equal(word(wh), pair.get(k), String(wh));
    }
    assert.deepEqual([...pair.values()], ["300Wh", "500Wh", "700Wh", "1000Wh", "2000Wh", "拡張バッテリー"]);
  }
  assert.equal(powerNear(0), null);
  assert.equal(powerNear(NaN), null);
});
