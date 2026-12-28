import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";

// 会長の決定（2026-12-28）：メーカーの取扱説明書は出典にしない。読む人に「説明書で確かめて」とすすめる文はよい
// rokuga-nissuu の Honda の使い方サポートは、説明書にあたるかをグループ社長に確認中（決まったら、ここから外す）
const ASKING = ["https://www.honda.co.jp/manual-access/support/driverecorder/j/072a/question-072a.html"];
const URL_NG = /makita\.co\.jp\/product\/files\/(?!catalog)|\/owner\/manual\/|manual-access|support\.apple\.com\/[^"]*\/guide\/|torisetsu|toriatsukai/i;

test("メーカーの取扱説明書を出典にしていない", () => {
  let n = 0;
  for (const dir of ["../src/tools/", "../src/en/tools/"])
    for (const slug of readdirSync(new URL(dir, import.meta.url))) {
      const f = new URL(`${dir}${slug}/meta.json`, import.meta.url);
      if (!existsSync(f)) continue;
      n++;
      for (const s of JSON.parse(readFileSync(f, "utf8")).sources ?? []) {
        if (ASKING.includes(s.url)) continue;
        assert.doesNotMatch(s.url, URL_NG, slug);
        assert.doesNotMatch(s.name, /取扱説明書|ユーザガイド|owner's manual|user manual/i, slug);
      }
      const body = readFileSync(new URL(`${dir}${slug}/body.html`, import.meta.url), "utf8");
      assert.doesNotMatch(body, URL_NG, slug);
      assert.doesNotMatch(body, /説明書(に(は|も)|では)[^。]*(書かれて|記載|とあり)/, slug);
    }
  assert.ok(n > 150);
});
