import { num, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { toWareki, yearToWareki, fromWareki, parseEraYear, ERAS } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const int = (id) => {
  const n = num(id);
  return Number.isInteger(n) ? n : NaN;
};
const fd = (a) => `${a[0]}年${a[1]}月${a[2]}日`;
const OLD = "<p class=\"note\">明治5年（1872年）までは旧暦でした。ここでの日付は現在の暦（グレゴリオ暦）にそろえたものです。</p>";

function show(title, main, detail) {
  setText("r-title", title);
  setText("r-main", main);
  setHTML("r-detail", detail);
}

function update() {
  const toW = radio("dir") === "toW";
  $("#box-toW").hidden = !toW;
  $("#box-toS").hidden = toW;
  if (toW) {
    const y = int("sy");
    const m = int("sm");
    const d = int("sd");
    const hasMd = !Number.isNaN(m) || !Number.isNaN(d);
    if (hasMd) {
      if (Number.isNaN(m) || Number.isNaN(d)) return show("和暦", "—", "月と日は両方入れてください。年だけなら、月と日は空欄にします。");
      const r = toWareki(y, m, d);
      if (!r.valid) return show("和暦", "—", escapeHTML(r.reason));
      return show("和暦", r.full, `<dl><dt>西暦</dt><dd>${y}年${m}月${d}日</dd><dt>元号・年</dt><dd>${r.label}（略号 ${r.abbr}${r.year}）</dd></dl>` + (r.boundaryNote ? `<p class="note">${r.boundaryNote}</p>` : "") + (r.oldCalendar ? OLD : ""));
    }
    const r = yearToWareki(y);
    if (!r.valid) return show("和暦", "—", escapeHTML(r.reason));
    const main = r.list.map((x) => x.label).join(" ／ ");
    const dl = r.list.map((x) => `<dt>${x.label}</dt><dd>${x.partial ? fd(x.from) + "〜" + fd(x.to) : "1年を通して"}</dd>`).join("");
    return show("和暦", main, `<dl><dt>西暦</dt><dd>${y}年</dd>${dl}</dl>` + (r.list.length > 1 ? `<p class="note">この年は改元があり、2つの元号にまたがります。</p>` : "") + (y === 1868 ? `<p class="note">1868年の前半は慶応4年です（このツールでは9月8日以降を明治元年としています）。</p>` : "") + (y <= 1872 ? OLD : ""));
  }
  const era = $("#era").value;
  const year = parseEraYear($("#wy").value);
  const m = int("wm");
  const d = int("wd");
  const hasMd = !Number.isNaN(m) || !Number.isNaN(d);
  if (hasMd && (Number.isNaN(m) || Number.isNaN(d))) return show("西暦", "—", "月と日は両方入れてください。年だけなら、月と日は空欄にします。");
  const r = fromWareki({ era, year, month: hasMd ? m : null, day: hasMd ? d : null });
  if (!r.valid) return show("西暦", "—", escapeHTML(r.reason));
  if (r.dateGiven) return show("西暦", `${r.y}年${r.m}月${r.d}日`, `<dl><dt>和暦</dt><dd>${r.label}${r.m}月${r.d}日</dd></dl>` + (r.y <= 1872 ? OLD : ""));
  const range = fd(r.from) === `${r.y}年1月1日` && fd(r.to) === `${r.y}年12月31日` ? "" : `<dt>${r.label}の範囲</dt><dd>${fd(r.from)}〜${fd(r.to)}</dd>`;
  show("西暦", `${r.y}年`, `<dl><dt>和暦</dt><dd>${r.label}</dd>${range}</dl>` + (range ? `<p class="note">改元の年のため、${r.y}年のうちの一部です。</p>` : ""));
}

live(form, update);
