import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { SIZE_UNITS, SPEED_UNITS, transferSeconds, effectiveMBps, requiredMbps, formatDuration } from "./calc.js";

const form = $("#calc-form");
const sizeUnit = $("#size-unit");
const speedUnit = $("#speed-unit");
sizeUnit.innerHTML = SIZE_UNITS.map((u) => `<option value="${u.key}"${u.key === "GB" ? " selected" : ""}>${escapeHTML(u.label)}</option>`).join("");
speedUnit.innerHTML = SPEED_UNITS.map((u) => `<option value="${u.key}"${u.key === "Gbps" ? " selected" : ""}>${escapeHTML(u.label)}</option>`).join("");

$("#preset").addEventListener("change", (e) => {
  if (e.target.value !== "") {
    $("#eff").value = e.target.value;
    e.target.value = "";
    update();
  }
});

function update() {
  const size = num("size");
  const speed = num("speed");
  const eff = num("eff");
  const ideal = transferSeconds(size, sizeUnit.value, speed, speedUnit.value, 100);
  const real = transferSeconds(size, sizeUnit.value, speed, speedUnit.value, eff);
  if (!Number.isFinite(real)) {
    setText("r-main", "—");
    setHTML("r-detail", "サイズ・回線速度・実効率（1〜100%）を入れてください。");
    setHTML("rev-detail", "サイズと実効率を入れてください。");
    return;
  }
  setText("r-main", "約 " + formatDuration(real));
  const mbps = effectiveMBps(speed, speedUnit.value, eff);
  setHTML(
    "r-detail",
    `<dl><dt>理論値（実効率 100%）</dt><dd>${formatDuration(ideal)}</dd>` +
      `<dt>実際の速さの目安</dt><dd>約 ${fmt(mbps, 1)} MB/s（${fmt(speed * (eff / 100), 1)} ${speedUnit.value} 相当）</dd>` +
      `<dt>1バイト＝8ビット</dt><dd>${fmt(speed, 2)} ${speedUnit.value} ÷ 8 ＝ ${fmt(speed * (speedUnit.value === "Gbps" ? 1000 : 1) / 8, 2)} MB/s が理論上の上限</dd></dl>`
  );
  const sec = (num("hh") || 0) * 3600 + (num("mm") || 0) * 60;
  const need = requiredMbps(size, sizeUnit.value, sec, eff);
  if (!Number.isFinite(need)) {
    setHTML("rev-detail", "時間を 1 分以上で入れてください。");
  } else {
    setHTML("rev-detail", `<dl><dt>必要な回線速度の目安</dt><dd>約 ${fmt(need, need < 10 ? 1 : 0)} Mbps 以上（実効率 ${fmt(eff, 0)}% を見込む）</dd></dl>`);
  }
}

live(form, update);
live($("#r-form"), update);
