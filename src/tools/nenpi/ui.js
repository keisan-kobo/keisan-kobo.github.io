import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { fuelEconomy, tripCost } from "./calc.js";

const form = $("#calc-form");
const val = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

// 燃費の欄を手で直すまでは、満タン法の結果を入れておく
let own = false;
$("#k2").addEventListener("input", () => (own = true));

function update() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  $("#mode-eco").style.display = mode === "eco" ? "" : "none";
  $("#mode-cost").style.display = mode === "cost" ? "" : "none";
  if (mode === "eco") {
    setText("r-title", "燃費の目安");
    setText("r-unit", "km/L");
    const r = fuelEconomy({ distance: val("d1"), liters: val("l1"), price: val("price") });
    if (!r.valid) {
      setText("r-main", "—");
      setHTML("r-detail", escapeHTML(r.reason));
      return;
    }
    setText("r-main", fmt(r.kmpl, 2));
    if (!own) $("#k2").value = Math.round(r.kmpl * 100) / 100;
    setHTML(
      "r-detail",
      `<dl><dt>100km あたり</dt><dd>${fmt(r.litersPer100km, 2)} L</dd>` +
        (r.total !== undefined ? `<dt>今回のガソリン代</dt><dd>${fmt(r.total, 0)} 円</dd><dt>1kmあたり</dt><dd>${fmt(r.perKm, 1)} 円</dd>` : "") +
        `</dl><p class="note">満タン法の1回ぶんの値です。数回の平均で見るとぶれが小さくなります。</p>`
    );
  } else {
    setText("r-title", "ガソリン代の目安（1回）");
    setText("r-unit", "円");
    const r = tripCost({ distance: val("d2"), kmpl: val("k2"), price: val("price"), roundTrip: $("#rt").checked, tripsPerMonth: val("tpm") });
    if (!r.valid) {
      setText("r-main", "—");
      setHTML("r-detail", escapeHTML(r.reason));
      return;
    }
    setText("r-main", fmt(r.cost, 0));
    setHTML(
      "r-detail",
      `<dl><dt>走る距離</dt><dd>${fmt(r.km, 1)} km${$("#rt").checked ? "（往復）" : ""}</dd><dt>必要なガソリン</dt><dd>${fmt(r.liters, 2)} L</dd><dt>1kmあたり</dt><dd>${fmt(r.perKm, 1)} 円</dd>` +
        (r.month !== undefined ? `<dt>1か月</dt><dd>${fmt(r.month, 0)} 円（${fmt(r.monthLiters, 1)} L）</dd><dt>1年（12か月）</dt><dd>${fmt(r.year, 0)} 円（${fmt(r.yearLiters, 0)} L）</dd>` : "") +
        `</dl><p class="note">同じ燃費・単価で走り続けた場合の目安です。</p>`
    );
  }
}

live(form, update);
