// 版の番号（scripts/version.mjs）：古い共通ファイルと新しい ui.js が混ざらないようにするしくみ
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { stampVersions } from "../scripts/version.mjs";

const BASE = {
  "styles.css": "body{margin:0}\n",
  "assets/common.js": "export const a = 1;\n",
  "tools/x/calc.js": "export const c = 2;\n",
  "tools/x/ui.js": 'import { a } from "/assets/common.js";\nimport {\n  c,\n} from "./calc.js";\nconst s = [$("#from"), num("x")];\n',
  "tools/y/calc.js": 'export { c } from "../x/calc.js";\n',
  "tools/y/ui.js": 'import { c } from "./calc.js";\n',
  "tools/x/index.html": '<link rel="stylesheet" href="/styles.css"><a href="/tools/y/">y</a><script type="module" src="/tools/x/ui.js"></script>',
};
function run(change = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ver-"));
  try {
    for (const [f, text] of Object.entries({ ...BASE, ...change })) {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.writeFileSync(path.join(dir, f), text);
    }
    const { errors, versions } = stampVersions(dir);
    return { errors, v: Object.fromEntries(versions), read: (f) => fs.readFileSync(path.join(dir, f), "utf8") };
  } finally {
    // 読み終えてから消す
    setImmediate(() => fs.rmSync(dir, { recursive: true, force: true }));
  }
}

test("HTML と、ui.js・calc.js の中の import に、同じ番号が付く", () => {
  const { errors, v, read } = run();
  assert.deepEqual(errors, []);
  for (const x of Object.values(v)) assert.match(x, /^[0-9a-f]{8}$/);
  assert.equal(read("tools/x/index.html"), `<link rel="stylesheet" href="/styles.css?v=${v["/styles.css"]}"><a href="/tools/y/">y</a><script type="module" src="/tools/x/ui.js?v=${v["/tools/x/ui.js"]}"></script>`);
  const ui = read("tools/x/ui.js");
  assert.ok(ui.includes(`from "/assets/common.js?v=${v["/assets/common.js"]}"`) && ui.includes(`from "./calc.js?v=${v["/tools/x/calc.js"]}"`));
  assert.ok(ui.includes('[$("#from"), num("x")]')); // import でない文字列は変えない
  assert.ok(read("tools/y/calc.js").includes(`"../x/calc.js?v=${v["/tools/x/calc.js"]}"`));
});

test("中身が同じなら番号も同じ（改行コードが違っても）", () => {
  const crlf = Object.fromEntries(Object.entries(BASE).map(([k, t]) => [k, t.replace(/\n/g, "\r\n")]));
  assert.deepEqual(run().v, run().v);
  assert.deepEqual(run(crlf).v, run().v);
});

test("共通ファイルが変わると、それを読み込む側の番号も変わる。関係ないものは変わらない", () => {
  const a = run().v;
  const b = run({ "assets/common.js": "export const a = 9;\n" }).v;
  const diff = (p, q) => Object.keys(p).filter((k) => p[k] !== q[k]).sort();
  assert.deepEqual(diff(a, b), ["/assets/common.js", "/tools/x/ui.js"]);
  assert.deepEqual(diff(a, run({ "tools/x/calc.js": "export const c = 3;\n" }).v), ["/tools/x/calc.js", "/tools/x/ui.js", "/tools/y/calc.js", "/tools/y/ui.js"]);
});

test("番号を付けられない読み込みはエラーにする", () => {
  assert.equal(run({ "tools/y/ui.js": 'import "./nai.js";\n' }).errors.length, 1);
  assert.ok(run({ "tools/y/ui.js": 'await import("./calc.js");\n' }).errors.length >= 1);
  assert.ok(run({ "tools/x/calc.js": 'import "./ui.js";\n' }).errors.length >= 1);
});
