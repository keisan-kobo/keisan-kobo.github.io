import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";

// 会長の決定（2026-12-28）：メーカーの取扱説明書は出典にしない。読む人に「説明書で確かめて」とすすめる文はよい
// 公式サイトのサポート・FAQ はよい（グループ社長 2026-12-28 の答え1）
const URL_NG = /makita\.co\.jp\/product\/files\/(?!catalog)|\/owner\/manual\/|manual-access|support\.apple\.com\/[^"]*\/guide\/|torisetsu|toriatsukai/i;

test("メーカーの取扱説明書を出典にしていない", () => {
  let n = 0;
  for (const dir of ["../src/tools/", "../src/en/tools/"])
    for (const slug of readdirSync(new URL(dir, import.meta.url))) {
      const f = new URL(`${dir}${slug}/meta.json`, import.meta.url);
      if (!existsSync(f)) continue;
      n++;
      for (const s of JSON.parse(readFileSync(f, "utf8")).sources ?? []) {
        assert.doesNotMatch(s.url ?? "", URL_NG, slug);
        assert.doesNotMatch(s.name, /取扱説明書|ユーザガイド|owner's manual|user manual/i, slug);
      }
      const body = readFileSync(new URL(`${dir}${slug}/body.html`, import.meta.url), "utf8");
      assert.doesNotMatch(body, URL_NG, slug);
      assert.doesNotMatch(body, /説明書(に(は|も)|では)[^。]*(書かれて|記載|とあり)/, slug);
    }
  assert.ok(n > 150);
});

// グループ社長（2026-12-28 の返事2）：マキタの条件で、マキタのサイトへはリンクしない。Honda はリンクに連絡を求めているので同じ。出どころは文字（製品ページの名前と確認日）で残す
// ANA と JAL も、リンクには申し込みと返事が要る（2026-12-29 確認）
test("マキタ・Honda・ANA・JAL のサイトへのリンクがなく、出どころが確認日つきの文字で残っている", () => {
  for (const dir of ["../src/tools/", "../src/en/tools/"])
    for (const slug of readdirSync(new URL(dir, import.meta.url)))
      for (const name of ["meta.json", "body.html", "ui.js", "calc.js"]) {
        const f = new URL(`${dir}${slug}/${name}`, import.meta.url);
        if (existsSync(f)) assert.doesNotMatch(readFileSync(f, "utf8"), /makita\.(co\.jp|biz)|makita-product|honda\.co\.jp|global\.honda|\bana\.co\.jp|\bjal\.(co\.jp|com)/i, `${slug}/${name}`);
      }
  for (const [slug, n] of [["makita-juuden-jikan", 5], ["marunoko-kirikomi", 4], ["tool-battery-wh", 3], ["engine-oil-koukan", 1], ["rokuga-nissuu", 1], ["mah-wh", 1]]) {
    const { sources } = JSON.parse(readFileSync(new URL(`../src/tools/${slug}/meta.json`, import.meta.url), "utf8"));
    const m = sources.filter((s) => /^(マキタ|Honda|ANA)公式サイトの/.test(s.name));
    assert.equal(m.length, n, slug);
    for (const s of m) assert.match(s.note, /\d{4}-\d{2}-\d{2} 確認$/, s.name);
    // リンクのない出典は、文字のまま出せる物だけ（ほかの出典の url の書き忘れを見つける）
    for (const s of sources) assert.ok(s.url || m.includes(s), s.name);
  }
});
