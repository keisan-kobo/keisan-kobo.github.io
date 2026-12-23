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
  [1100, "1000Wh", "portable-power-1000wh-hikaku", "1000Whクラスの比較"],
  [2200, "2000Wh", "portable-power-2000wh-hikaku", "2000Wh以上の比較"],
  [Infinity, "拡張バッテリー", "portable-power-2000wh-hikaku", "2000Wh以上の比較"],
];
export function powerNear(wh) {
  if (!(wh > 0)) return null;
  const [, word, slug, label] = POWER.find(([max]) => wh <= max);
  return { links: [{ label: `ポータブル電源 ${word}`, q: `ポータブル電源 ${word}` }], page: { label, url: `${D}${slug}/` } };
}
