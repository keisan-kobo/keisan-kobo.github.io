// dist/ の js と css の読み込みに、中身から作る版の番号（?v=ハッシュ8文字）を付ける。
// 公開の直後に、ブラウザに残った古い common.js や styles.css が新しい ui.js と混ざらないようにするため。
// - 番号は「import を書き換えたあとの中身」から作る。import 先が変われば、読み込む側の番号も変わる。
// - 中身が同じなら番号も同じ（改行コードの違いは無視する）。
// - 読み込みは静的な import だけを扱う。1つでも番号なしが残ればエラーを返し、公開を止める。
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const IMPORT = /(\bfrom\s*|\bimport\s*)(["'])((?:\.{1,2}\/|\/)[^"'\n]+)\2/g;
const HTML_REF = /(<(?:script|link)\b[^>]*?\s(?:src|href)=")(\/[^"]+\.(?:js|css))(?:\?[^"]*)?(")/g;

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

export const hash8 = (text) => crypto.createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex").slice(0, 8);

/** dist を書き換える。戻り値 { errors, versions: Map<"/assets/common.js", "1a2b3c4d"> } */
export function stampVersions(dist) {
  const errors = [];
  const versions = new Map();
  const doing = new Set();
  const files = walk(dist);
  const urlOf = (file) => "/" + path.relative(dist, file).split(path.sep).join("/");
  const known = new Set(files.map(urlOf));

  function stampJs(url) {
    if (versions.has(url)) return versions.get(url);
    if (doing.has(url)) {
      errors.push(`${url}: import が循環していて、版の番号を付けられません`);
      return "";
    }
    doing.add(url);
    const file = path.join(dist, url);
    const src = fs.readFileSync(file, "utf8");
    if (/\bimport\s*\(/.test(src)) errors.push(`${url}: 動的な import() には版の番号を付けられません`);
    const out = src.replace(IMPORT, (all, head, q, spec) => {
      const target = path.posix.resolve(path.posix.dirname(url), spec.split("?")[0]);
      if (!known.has(target)) {
        errors.push(`${url}: import 先がありません ${spec}`);
        return all;
      }
      return `${head}${q}${spec.split("?")[0]}?v=${stampJs(target)}${q}`;
    });
    if (out !== src) fs.writeFileSync(file, out);
    versions.set(url, hash8(out));
    doing.delete(url);
    return versions.get(url);
  }

  for (const url of known) if (url.endsWith(".js")) stampJs(url);
  for (const url of known) if (url.endsWith(".css")) versions.set(url, hash8(fs.readFileSync(path.join(dist, url), "utf8")));
  for (const file of files.filter((f) => f.endsWith(".html"))) {
    const src = fs.readFileSync(file, "utf8");
    const out = src.replace(HTML_REF, (all, head, url, tail) => {
      if (!versions.has(url)) {
        errors.push(`${urlOf(file)}: 読み込むファイルがありません ${url}`);
        return all;
      }
      return `${head}${url}?v=${versions.get(url)}${tail}`;
    });
    if (out !== src) fs.writeFileSync(file, out);
  }
  return { errors, versions };
}
