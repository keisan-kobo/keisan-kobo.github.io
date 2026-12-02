import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { APPLIANCES, applianceCost, energyCost, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yenFmt = (n, d = 0) => fmt(roundTo(n, d), d);

// 比較表：行のボタンで W を入力に入れる
$("#season-rows").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-w]");
  if (!b) return;
  $("#watts").value = b.dataset.w;
  update();
});

function renderSeason(tariff, hours, mdays) {
  const t = Number.isFinite(tariff) ? tariff : 31;
  const h = Number.isFinite(hours) ? hours : NaN;
  const md = Number.isFinite(mdays) ? mdays : 30;
  if (!(h >= 0 && h <= 24 && md >= 0 && md <= 31 && t >= 0)) {
    setHTML("season-rows", `<tr><td colspan="4">上の入力（時間 0〜24、日数 0〜31、単価 0 以上）を確かめてください。</td></tr>`);
    return;
  }
  const rows = APPLIANCES.map((a) => {
    const hourLo = (a.lo / 1000) * t;
    const hourHi = (a.hi / 1000) * t;
    const monLo = hourLo * h * md;
    const monHi = hourHi * h * md;
    return `<tr><td><strong>${escapeHTML(a.name)}</strong><br><span class="small">${escapeHTML(a.note)}</span><br><button type="button" class="sub" data-w="${a.lo}">弱 ${a.lo}W</button> <button type="button" class="sub" data-w="${a.hi}">強 ${a.hi}W</button></td>` +
      `<td class="num">${a.lo}〜${a.hi} W${a.verified ? "" : "（目安）"}</td><td class="num">${yenFmt(hourLo, 1)}〜${yenFmt(hourHi, 1)} 円</td><td class="num">${fmt(roundTo(monLo, 0))}〜${fmt(roundTo(monHi, 0))} 円</td></tr>`;
  }).join("");
  setHTML("season-rows", rows);
}

function update() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  $("#mode-w").style.display = mode === "w" ? "" : "none";
  $("#mode-kwh").style.display = mode === "kwh" ? "" : "none";
  $("#season").style.display = mode === "w" ? "" : "none";

  renderSeason(num("tariff"), num("hours"), num("mdays"));

  if (mode === "w") {
    const r = applianceCost({ watts: v("watts"), hoursPerDay: v("hours"), tariff: v("tariff"), monthDays: v("mdays"), yearDays: v("ydays") });
    setText("r-title", "電気代の目安");
    if (!r.valid) {
      setText("r-main", "—");
      setText("r-main-unit", "円 / 1か月");
      setHTML("r-detail", escapeHTML(r.reason));
      return;
    }
    setText("r-main", fmt(roundTo(r.month, 0)));
    setText("r-main-unit", "円 / 1か月");
    setHTML(
      "r-detail",
      `<dl><dt>1時間</dt><dd>${yenFmt(r.hour, 2)} 円（${fmt(roundTo(r.kwhHour, 3), 3)} kWh）</dd>` +
        `<dt>1日</dt><dd>${yenFmt(r.day, 1)} 円（${fmt(roundTo(r.kwhDay, 3), 3)} kWh）</dd>` +
        `<dt>1か月</dt><dd>${fmt(roundTo(r.month, 0))} 円（${fmt(roundTo(r.kwhMonth, 1), 1)} kWh）</dd>` +
        `<dt>1年</dt><dd>${fmt(roundTo(r.year, 0))} 円（${fmt(roundTo(r.kwhYear, 1), 1)} kWh）</dd></dl>` +
        `<p class="note">この W 数でずっと動き続けた場合の金額です。温度制御で入り切りする家電は、実際はこれより低くなります。${r.zero ? "消費電力か単価が 0 なので 0 円になっています。" : ""}</p>`
    );
  } else {
    const r = energyCost(v("kwh"), v("days"), v("tariff"));
    setText("r-title", "期間の電気代の目安");
    if (!r.valid) {
      setText("r-main", "—");
      setText("r-main-unit", "円");
      setHTML("r-detail", escapeHTML(r.reason));
      return;
    }
    setText("r-main", fmt(roundTo(r.total, 0)));
    setText("r-main-unit", "円（入力した期間の合計）");
    setHTML(
      "r-detail",
      `<dl><dt>1日あたり</dt><dd>${yenFmt(r.day, 1)} 円（${fmt(roundTo(r.kwhDay, 3), 3)} kWh）</dd>` +
        `<dt>30日あたり</dt><dd>${fmt(roundTo(r.month30, 0))} 円</dd>` +
        `<dt>365日あたり</dt><dd>${fmt(roundTo(r.year365, 0))} 円</dd>` +
        `<dt>24時間の平均</dt><dd>約 ${fmt(roundTo(r.avgW, 1), 1)} W</dd></dl>` +
        `<p class="note">期間が1年でないときは、同じペースで続けた場合の参考値です。平均 W は、期間中ずっと動いていたと考えた値です。</p>`
    );
  }
}

live(form, update);
