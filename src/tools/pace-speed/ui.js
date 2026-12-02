import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { RACES, SPEED_MIN, SPEED_MAX, fromSpeed, mphToKmh, paceToSec, paceSecToKmh, formatPace, formatDuration, finishSec } from "./calc.js";

const form = $("#calc-form");

function currentSpeed() {
  const mode = $("#mode").value;
  $("#f-kmh").style.display = mode === "kmh" ? "" : "none";
  $("#f-mph").style.display = mode === "mph" ? "" : "none";
  $("#f-pace").style.display = mode === "pace" ? "" : "none";
  if (mode === "kmh") return num("kmh");
  if (mode === "mph") return mphToKmh(num("mph"));
  return paceSecToKmh(paceToSec(num("pmin"), num("psec")));
}

function update() {
  const kmh = currentSpeed();
  const r = fromSpeed(kmh);
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `速度は ${SPEED_MIN}〜${SPEED_MAX}km/h の範囲で入れてください（ペースは秒を 0〜59 で）。`);
    setHTML("r-table", "");
    setHTML("r-dist", "");
    return;
  }
  setText("r-main", formatPace(r.paceSec));
  setHTML(
    "r-detail",
    `<dl><dt>時速</dt><dd>${fmt(r.kmh, 2)} km/h</dd><dt>マイル表示</dt><dd>${fmt(r.mph, 2)} mph（${formatPace(r.paceMileSec)} 分/マイル）</dd></dl>`
  );
  const rows = RACES.map((x) => `<tr><td>${escapeHTML(x.label)}</td><td class="num">${formatDuration(finishSec(x.km, r.paceSec))}</td></tr>`).join("");
  setHTML("r-table", `<table><thead><tr><th>距離</th><th class="num">所要時間（h:mm:ss）</th></tr></thead><tbody>${rows}</tbody></table>`);
  const d = num("dist");
  setHTML(
    "r-dist",
    d > 0
      ? `${fmt(d, 3)}km の所要時間：<strong>${formatDuration(finishSec(d, r.paceSec))}</strong>（h:mm:ss）`
      : "距離（km）を入れると、そのペースでの所要時間が出ます。"
  );
}

live(form, update);
