import { num, fmt, live, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare } from "./calc.js";

const form = $("#calc-form");
const IDS = ["price", "years", "fees", "resale", "loanDown", "loanRate", "zDown", "zRate", "zResidual", "zExtra", "leaseMonthly", "leaseUpfront", "leaseOther", "leaseBuyout"];
const yen = (n) => fmt(Math.round(n)) + " 円";

function update() {
  const p = {};
  for (const id of IDS) {
    const n = num(id);
    p[id] = Number.isNaN(n) ? "" : n;
  }
  p.zEnd = document.querySelector('input[name="zEnd"]:checked').value;
  const r = compare(p);
  if (!r.valid) {
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  // リースの月額が空欄・0円や、万円のつもりの数なら、総額を出さない
  const leaseNg = !(p.leaseMonthly > 0) ? "月額を入れてください" : p.leaseMonthly < 1000 ? "円で入れてください" : "";
  const rows = r.rows
    .map((x) => {
      if (x.key === "lease" && leaseNg) return `<tr><td>${x.label}</td><td class="num">—</td><td colspan="3">—（${leaseNg}）</td></tr>`;
      const monthly = x.monthly === null ? "—" : yen(x.monthly);
      const keep = x.keeps ? "残る" : "残らない";
      const net = x.keeps ? yen(x.net) : "—（車が残らないため引かない）";
      return `<tr><td>${x.label}</td><td class="num">${monthly}</td><td class="num">${yen(x.total)}</td><td>${keep}</td><td class="num">${net}</td></tr>`;
    })
    .join("");
  const z = r.rows[2];
  const note =
    `<p class="note">期間は ${r.months} か月。` +
    (z.amount > 0 && z.residual > 0 ? `残価設定型：残価 ${yen(z.residual)} を据え置き、利息の合計は約 ${fmt(z.interest)} 円です。` : "") +
    `金額はすべて入力値による目安・試算で、順位や推奨は付けていません。</p>` +
    `<p>税金・車検・保険などの維持費は入れていません（リースは月額に含まれることがあり、そのままは比べられません）。返却は走行距離や傷で追加の支払いが出ることがあります。</p>`;
  setHTML(
    "r-detail",
    `<div class="table-wrap"><table><thead><tr><th>方法</th><th class="num">毎月</th><th class="num">支払総額</th><th>期間終了時の車</th><th class="num">実質（想定売却額を引く）</th></tr></thead><tbody>${rows}</tbody></table></div>` + note
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { price: 1000 }, { fees: 1000, resale: 1000, loanDown: 1000, zDown: 1000, zResidual: 1000 });
