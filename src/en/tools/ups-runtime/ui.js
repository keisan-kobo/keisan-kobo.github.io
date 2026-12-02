import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { ratedWatts, batteryWh, runtimeMinutes, requiredWh, formatMinutes, REASON_INPUT, REASON_RANGE } from "./calc.js";

const form = $("#calc-form");
const modeSel = $("#rated-mode");

function pct(id) {
  const v = num(id);
  return Number.isFinite(v) ? v / 100 : NaN;
}

function update() {
  const byVa = modeSel.value === "va";
  $("#mode-w").hidden = byVa;
  $("#mode-va").hidden = !byVa;

  const rated = byVa ? ratedWatts(num("va"), num("pf")) : num("ratedw");
  const ratedW = Number.isFinite(rated) && rated > 0 ? rated : NaN;
  const wh = batteryWh({ wh: num("bwh"), volt: num("bv"), ah: num("bah"), count: num("bc") });
  const loadW = num("load");
  const usable = pct("usable");
  const efficiency = pct("eff");
  const health = Number($("#health").value) / 100;

  const r = runtimeMinutes({ batteryWh: wh, loadW, usable, efficiency, health, ratedW });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", wh > 0 && loadW > 0 ? REASON_RANGE : REASON_INPUT);
  } else {
    setText("r-main", "About " + formatMinutes(r.minutes));
    let html = `<dl><dt>Battery capacity</dt><dd>${fmt(wh, 1)} Wh</dd>`;
    if (Number.isFinite(ratedW)) {
      html += `<dt>UPS watt rating</dt><dd>${fmt(ratedW, 0)} W (your load is ${fmt(r.loadRatio * 100, 0)}% of it)</dd>`;
    }
    html += `</dl>`;
    if (r.overloaded) {
      html += `<p><strong>Warning: your equipment (${fmt(loadW, 0)} W) is more than the UPS watt rating (${fmt(ratedW, 0)} W).</strong> The UPS can overload and shut off. Unplug something or choose a UPS with a higher watt rating.</p>`;
    } else if (r.loadRatio >= 0.8) {
      html += `<p>Your load is 80% or more of the UPS watt rating. Consider a larger UPS for some headroom.</p>`;
    }
    setHTML("r-detail", html);
  }

  const need = requiredWh({ loadW, minutes: num("target"), usable, efficiency, health });
  if (!Number.isFinite(need)) {
    setHTML("t-detail", "Enter the load in watts and the time you want.");
  } else {
    setHTML(
      "t-detail",
      `<dl><dt>Battery capacity needed</dt><dd>About ${fmt(Math.ceil(Math.round(need * 1e6) / 1e6), 0)} Wh or more</dd></dl>` +
        `<p class="small">An estimate that includes the usable share, efficiency and battery condition above. Check the manufacturer's runtime chart for the real UPS.</p>`
    );
  }
}

live(form, update);
live($("#t-form"), update);
