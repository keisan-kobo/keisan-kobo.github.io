import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { SYSTEMS, BREAKER_SIZES, CONTINUOUS_FRACTION, convert, breakerCheck, displayDigits } from "./calc.js";

const form = $("#calc-form");
$("#sys").innerHTML = SYSTEMS.map((s) => `<option value="${s.id}">${escapeHTML(s.label)}</option>`).join("");
$("#breaker").innerHTML = `<option value="">No breaker check</option>` + BREAKER_SIZES.map((a) => `<option value="${a}">${a} A breaker</option>`).join("");
$("#breaker").value = "15";

function update() {
  const mode = $("#mode").value;
  const sys = SYSTEMS.find((s) => s.id === $("#sys").value) || SYSTEMS[0];
  const custom = num("vcustom");
  const useCustom = Number.isFinite(custom) && custom > 0;
  const volts = useCustom ? custom : sys.v;
  const dc = !useCustom && sys.kind === "dc";
  const isW = mode === "w2a";
  setText("value-label", isW ? "Power" : "Current");
  setText("value-unit", isW ? "W" : "A");
  $("#pf-field").hidden = dc;
  setText("r-label", isW ? "Current (estimate)" : "Power (estimate)");
  setText("r-unit", isW ? "A" : "W");
  const pfRaw = num("pf");
  const pf = dc ? 1 : Number.isNaN(pfRaw) ? ($("#pf").value.trim() === "" ? 1 : NaN) : pfRaw;
  const r = convert({ mode, volts, value: num("value"), pf });
  if (!r.ok) {
    setText("r-main", "—");
    const msg = { value: "Enter a value above 0.", pf: "Power factor must be above 0 and at most 1.", volts: "Check the voltage." };
    setHTML("r-detail", msg[r.error] || "Check your entries.");
    return;
  }
  const f = (x) => fmt(x, displayDigits(x));
  const main = isW ? r.amps : r.watts;
  setText("r-main", f(main));
  let html = `<dl><dt>Real power</dt><dd>${f(r.watts)} W (${f(r.kw)} kW)</dd><dt>Current</dt><dd>${f(r.amps)} A</dd><dt>Apparent power</dt><dd>${f(r.va)} VA (${f(r.kva)} kVA)</dd><dt>Used</dt><dd>${fmt(volts, 2)} V, power factor ${dc ? "1 (DC)" : pf === 1 ? "1 (default)" : fmt(pf, 3)}</dd></dl>`;
  const b = Number($("#breaker").value);
  if (!dc && b > 0) {
    const c = breakerCheck({ loadAmps: r.amps, breakerAmps: b, volts });
    if (c.ok) {
      html += `<dl><dt>${b} A breaker at ${fmt(volts, 0)} V</dt><dd>${f(c.ratedW)} W rating; load is ${fmt(c.ratio * 100, 0)}% of it</dd><dt>${fmt(CONTINUOUS_FRACTION * 100, 0)}% rule of thumb (3 hours or more)</dt><dd>${f(c.contA)} A (${f(c.contW)} W)</dd></dl>`;
      if (c.level === "over") html += `<p><strong>Over the breaker rating.</strong> Split the load across circuits.</p>`;
      else if (c.level === "caution") html += `<p><strong>Above 80% of the breaker rating.</strong> Fine for short runs on some loads, but may be too close for anything that runs 3 hours or more.</p>`;
      else html += `<p>At or under 80% of the breaker rating. Other loads on the same circuit still count.</p>`;
    }
  }
  if (!dc && r.watts >= 1000) html += `<p>Plug space heaters straight into a wall outlet, never into a power strip or extension cord.</p>`;
  html += `<p class="small">Estimates only. The nameplate on the device and your local code decide.</p>`;
  setHTML("r-detail", html);
}

live(form, update);
