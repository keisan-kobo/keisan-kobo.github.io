import { num, fmt, yen, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { RAID_LEVELS, raidUsable, tbToTiB, nasPower } from "./calc.js";

const form = $("#calc-form");
const levelSel = $("#level");
levelSel.innerHTML = RAID_LEVELS.map((l) => `<option value="${l.key}"${l.key === "raid5" ? " selected" : ""}>${escapeHTML(l.label)}</option>`).join("");

function update() {
  const r = raidUsable(levelSel.value, num("n"), num("tb"));
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
  } else {
    setText("r-main", fmt(r.usableTB, 2));
    const tib = tbToTiB(r.usableTB);
    setHTML(
      "r-detail",
      `<dl><dt>OS の表示（2進）</dt><dd>約 ${fmt(tib, 2)} TiB</dd>` +
        `<dt>ドライブの合計</dt><dd>${fmt(r.rawTB, 2)} TB（うち ${fmt(r.lostTB, 2)} TB は故障への備え）</dd>` +
        `<dt>使える割合</dt><dd>${fmt(r.efficiency * 100, 1)}%</dd>` +
        `<dt>故障への強さ</dt><dd>${escapeHTML(r.tolerance)}</dd></dl>`
    );
  }
  const p = nasPower(num("w"), num("price"));
  if (!p) {
    setHTML("r-power", "消費電力（W）と単価を入れてください。");
  } else {
    setHTML(
      "r-power",
      `<dl><dt>1か月（30日）</dt><dd>${fmt(p.kwhMonth, 1)} kWh ／ ${yen(p.yenMonth)}</dd>` +
        `<dt>1年（365日）</dt><dd>${fmt(p.kwhYear, 0)} kWh ／ ${yen(p.yenYear)}</dd></dl>`
    );
  }
}

live(form, update);
