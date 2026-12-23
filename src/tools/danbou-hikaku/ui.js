import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { compare, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function update() {
  const r = compare({
    powerKw: v("kw"),
    elecPrice: v("elec"),
    cop: v("cop"),
    heaterEff: v("heff"),
    keroPrice: v("kp"),
    keroHeat: v("kh"),
    keroEff: v("ke"),
    gasPrice: v("gp"),
    gasHeat: v("gh"),
    gasEff: v("ge"),
    lpgPrice: v("lp"),
    lpgKgPerM3: v("lk"),
    lpgHeatMjKg: v("lh"),
    lpgEff: v("le"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-note", escapeHTML(r.reason));
    setHTML("rows", `<tr><td colspan="4">${escapeHTML(r.reason)}</td></tr>`);
    return;
  }
  const best = r.rows.find((x) => x.key === r.cheapestKey);
  setText("r-main", best ? `${best.name}（1kWh の熱あたり 約 ${fmt(roundTo(best.perKwh, 1), 1)} 円）` : "—");
  setHTML("r-note", `<p class="note">効率・COP は目安（仮定）の入力値です。単価の空欄の熱源は比べていません。</p>`);
  setHTML(
    "rows",
    r.rows
      .map((x) => {
        if (x.status !== "ok") return `<tr><td><strong>${escapeHTML(x.name)}</strong></td><td colspan="3" class="small">${escapeHTML(x.note)}</td></tr>`;
        const hour = x.perHour === null ? "—" : `約 ${fmt(roundTo(x.perHour, 1), 1)} 円`;
        const [nm, sub] = x.name.replace("）", "").split("（");
        return `<tr><td><strong>${escapeHTML(nm)}</strong>${sub ? `<br><span class="small">${escapeHTML(sub)}</span>` : ""}</td><td class="num">約 ${fmt(roundTo(x.perKwh, 1), 1)} 円<br><span class="small">1MJ ${fmt(roundTo(x.perMJ, 2), 2)} 円</span></td><td class="num">${hour}</td><td class="num">${x.key === r.cheapestKey ? "最安" : Number.isFinite(x.ratio) ? "約 " + fmt(roundTo(x.ratio, 2), 2) + " 倍" : "—"}</td></tr>`;
      })
      .join("")
  );
}

live(form, update);
