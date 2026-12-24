import { num, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { poe, PORTS } from "./calc.js";

const form = $("#calc-form");
const zero = (id) => {
  const el = $("#" + id);
  return el.value.trim() === "" && !el.validity.badInput ? 0 : num(id);
};
const W = (x) => (Math.round(x * 100) / 100).toLocaleString("ja-JP") + "W";
const ARTICLE = { label: "家庭内LANの記事のPoEの節", url: "https://ouchicloudlab.github.io/articles/home-2-5gbe-network-2026/#poe" };

function update() {
  near(null); // 「足りません」で、足りる型番の例があるときだけ、下で出す
  const type = $("#type").value;
  const budget = num("budget");
  const ports = num("ports");
  const margin = num("margin"); // 空欄は0%とみなさず、入れてもらう
  const r = poe({ devices: ["a", "b", "c"].map((k) => ({ w: zero("w-" + k), n: zero("n-" + k) })), budget, ports, type, margin });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-title", `${r.n}台で合計${W(r.sum)}、${margin}%の余裕を入れると${W(r.need)}`);
  setText("r-main", { ok: r.classOver ? "足ります（機種によっては不足）" : "足ります", tight: "余裕が足りません", ng: "足りません" }[r.status]);
  const why = [];
  if (r.over.ports) why.push(`給電できるポートは${ports}つなので、${r.n - ports}台ぶん足りません。`);
  if (r.over.port) why.push(`${W(r.maxW)}の機器があります。${PORTS[type].name}のポートで機器が受け取れるのは${W(PORTS[type].pd)}までです。`);
  if (r.over.sum) why.push(`機器の合計${W(r.sum)}が、スイッチの給電の合計${W(budget)}を超えています。`);
  else if (r.over.margin) why.push(`機器の合計${W(r.sum)}は${W(budget)}に収まりますが、${margin}%の余裕を入れると${W(r.need)}で超えます。`);
  let html = why.map((x) => `<p>${x}</p>`).join("");
  html += `<dl><dt>必要なW（余裕込み）</dt><dd>${W(r.need)}</dd><dt>スイッチの給電の合計</dt><dd>${W(budget)}</dd><dt>${r.left >= 0 ? "残り" : "不足"}</dt><dd>${W(Math.abs(r.left))}</dd><dt>クラスの枠で数えた場合</dt><dd>${W(r.classSum)}</dd></dl>`;
  if (r.classOver && !r.over.sum) html += `<p><strong>クラスの枠で割り当てるスイッチでは、足りません。</strong>実際の消費電力でなく「クラス」の枠で数えるので${W(r.classSum)}になり、${W(budget)}を超えます。スイッチの説明書で、割り当て方を確かめてください。</p>`;
  if (r.status !== "ok") {
    html += r.fits.length
      ? `<p>どちらの数え方でも足りる型番の例：${r.fits.slice(0, 3).map((m) => `${m.maker} ${m.name}（${m.ports}ポート・合計${m.budget}W）`).join("、")}</p>`
      : r.maxW > 25.5
        ? `<p>25.5Wを超える機器があるので、PoE++（IEEE 802.3bt）対応で、給電の合計が${W(Math.ceil(Math.max(r.need, r.classSum)))}以上のスイッチが要ります。このページの型番の例は、PoE+（1ポート30W）までです。</p>`
        : `<p>このページの型番の例には、足りる機種がありません。スイッチを2台に分けるか、給電ポートが${r.n}口以上で、給電の合計が${W(Math.ceil(Math.max(r.need, r.classSum)))}以上の機種を探してください。</p>`;
    const m = r.fits[0];
    // 合計は収まっていて余裕だけが足りないときは、買い替えをすすめない
    if (m && r.status === "ng") near({ text: (r.over.sum ? "給電を増やすなら、" : "条件に合う型番の例。") + "給電の合計（版の違いに注意）を確かめて：", links: [{ label: `${m.maker} ${m.name}`, q: `${m.maker} ${m.name} PoEスイッチ` }], page: m.article ? ARTICLE : null });
  }
  setHTML("r-detail", html);
}

live(form, update);
