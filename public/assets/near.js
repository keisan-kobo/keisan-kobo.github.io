// 結果のすぐ下の1行（#near）の言葉を、答えに合わせて差し替える。
// リンクの元（タグ・rel）はビルドが出した1行だけにあり、ここでは検索の言葉と見出しだけを変える。
// 押したときに、その言葉が検索語として使われるだけで、入力値はどこにも送らない。

/** 1行に出す中身。null なら1行ごと隠す（答えが無い・買わなくてよいとき）
 * @param {{links:{label:string,q:string}[],text?:string,page?:{label:string,url:string}|null}|null} x */
export function near(x, root = document) {
  const p = root.querySelector("#near");
  if (!p) return;
  p.hidden = !x;
  if (!x) return;
  const box = p.querySelector(".near-links");
  const first = box.querySelector("a");
  const made = x.links.slice(0, 2).map(({ label, q }) => {
    const a = first.cloneNode(false);
    const u = new URL(first.href);
    u.searchParams.set("k", q);
    a.href = u.toString();
    a.textContent = `${label}（Amazon）`;
    return a;
  });
  box.replaceChildren(...made.flatMap((a, i) => (i ? ["、", a] : [a])));
  if (x.text) p.querySelector(".near-text").textContent = x.text;
  const page = p.querySelector(".near-page");
  if (page && x.page !== undefined) {
    page.hidden = !x.page;
    if (x.page) {
      const a = page.querySelector("a");
      a.href = x.page.url;
      a.textContent = x.page.label;
    }
  }
}

// 必要な容量（Wh）→ ポータブル電源のクラス。区切りは各ツールの「容量の目安」（sizeClass）と同じ
const D = "https://dengen-lab.github.io/articles/";
const POWER = [
  [300, "300Wh", "portable-power-kogata-200-300wh-hikaku", "200〜300Whの比較"],
  [500, "500Wh", "portable-power-500wh-hikaku", "500Whクラスの比較"],
  [700, "700Wh", "portable-power-1000wh-hikaku", "1000Whクラスの比較"],
  [1024, "1000Wh", "portable-power-1000wh-hikaku", "1000Whクラスの比較"],
  [2048, "2000Wh", "portable-power-2000wh-hikaku", "2000Wh以上の比較"],
  [Infinity, "拡張バッテリー", "portable-power-2000wh-hikaku", "2000Wh以上の比較"],
];
// 各クラスで売られている機種の定格出力の、大きいほう（W。でんげんラボの比較記事にあるメーカー公開値。2026-12-24 確認）
const MAX_W = { "300Wh": 600, "500Wh": 1000, "700Wh": 1000, "1000Wh": 1800, "2000Wh": 3000, 拡張バッテリー: 3600 };
const MAX_WH = 10240; // 拡張しても届く容量の例の、いちばん大きいもの。これを超えたら、すすめる物がない

export function powerNear(wh) {
  wh = Math.round(wh * 1e6) / 1e6; // 計算の誤差で境目を越えないように
  if (!(wh > 0)) return null;
  const [, word, slug, label] = POWER.find(([max]) => wh <= max);
  return { links: [{ label: `ポータブル電源 ${word}`, q: `ポータブル電源 ${word}` }], page: { label, url: `${D}${slug}/` } };
}

/** 容量（Wh）と定格出力（W）の両方で見て、すすめる1行と、すすめられないときの文を返す
 * @returns {{near:object|null, msg:string}} */
export function powerPick(wh, watt) {
  const n = powerNear(wh);
  if (!n) return { near: null, msg: "" };
  const w = Math.ceil(Math.round(watt * 1e6) / 1e6).toLocaleString("ja-JP");
  if (wh > MAX_WH) return { near: null, msg: "ポータブル電源1台（拡張バッテリーを足した場合も含む）では、まかなうのが難しい容量です。使う家電・時間・日数を減らして見直してください。" };
  if (watt > MAX_W[n.links[0].q.replace("ポータブル電源 ", "")])
    return { near: null, msg: `消費電力の大きい家電なので、容量より先に、定格出力が${w}W以上の機種を探してください。` };
  const cap = Math.ceil(Math.round(wh * 1e6) / 1e6).toLocaleString("ja-JP");
  // 拡張バッテリーは、対応する本体が無いと使えない
  const ext = wh > 2048 ? "（拡張バッテリーは、対応する本体につなぐ物です）" : "";
  return { near: { ...n, text: `容量${cap}Wh以上・定格出力${w}W以上の機種を探すなら${ext}：` }, msg: "" };
}
