// 入力の受け方（上位12ページの点検 2026-12-23 で見つかった不具合が戻らないように見張る）
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { live } from "../public/assets/common.js";
import { refund } from "../src/tools/iryouhi-koujo/calc.js";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("live：フォームの外の form=\"calc-form\" の欄でも再計算する（二重には呼ばない）", () => {
  const doc = new EventTarget();
  doc.getElementById = () => null;
  const before = globalThis.document;
  globalThis.document = doc;
  try {
    const form = new EventTarget();
    const inside = { form };
    form.contains = (el) => el === inside;
    let n = 0;
    live(form, () => n++);
    assert.equal(n, 1);
    const fire = (target) => {
      const e = new Event("input");
      Object.defineProperty(e, "target", { value: target });
      doc.dispatchEvent(e);
    };
    fire({ form }); // 外の欄
    assert.equal(n, 2);
    fire(inside); // 中の欄は form 側で受ける
    fire({ form: {} }); // 別のフォーム
    assert.equal(n, 2);
  } finally {
    globalThis.document = before;
  }
});

test("フォームの外の欄には必ず form=\"…\" がある（全ツール）", () => {
  for (const root of ["src/tools/", "src/en/tools/"])
    for (const slug of fs.readdirSync(new URL("../" + root, import.meta.url))) {
      const p = `${root}${slug}/body.html`;
      if (!fs.existsSync(new URL("../" + p, import.meta.url))) continue;
      const rest = read(p).replace(/<form\b[\s\S]*?<\/form>/g, "");
      for (const [tag] of rest.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)) assert.match(tag, /\sform="/, `${p}: ${tag}`);
    }
});

test("iryouhi-koujo：税率を選ぶと、控除の欄に値があってもその率で計算する", () => {
  assert.match(read("src/tools/iryouhi-koujo/ui.js"), /deductions: \$\("#pct"\)\.value === "auto" \? v\("ded"\) : ""/);
  const base = { paid: 215980, reimbursed: 30000, income: 4760000 };
  const auto = refund({ ...base, deductions: 1500000, pct: "auto" });
  assert.deepEqual([auto.pct, auto.pctAuto, auto.med.refund], [10, true, 8780]);
  const chosen = refund({ ...base, deductions: "", pct: "20" });
  // 手計算：控除額 85,980 × 20% × 1.021 ＝ 17,557.1
  assert.deepEqual([chosen.pct, chosen.pctAuto, chosen.med.refund], [20, false, 17557]);
});

test("kounetsuhi-zennen-hikaku：初期の行は1行だけ（例の月が合計に混ざらない）", () => {
  assert.equal([...read("src/tools/kounetsuhi-zennen-hikaku/ui.js").matchAll(/^addRow\(/gm)].length, 1);
});

test("styles.css：hidden を付けた欄は必ず消える（.field・.row2 の display に負けない）", () => {
  assert.match(read("public/styles.css"), /^\[hidden\]\{display:none!important\}/m);
});

test("例の行が複数あるツールには「例の行を消す」ボタンがある", () => {
  for (const s of ["kaden-tsumitate", "rolling-stock", "point-kanzan", "shuzen-tsumitate", "seikatsuhi-buntan"]) {
    assert.match(read(`src/tools/${s}/body.html`), /id="clear-example"/, s);
    assert.match(read(`src/tools/${s}/ui.js`), /exampleButton\(/, s);
  }
});
