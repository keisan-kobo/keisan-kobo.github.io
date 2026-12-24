import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { prorate } from "./calc.js";

const form = document.getElementById("calc-form");
const usd = (n, d = 2) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function update() {
  const rent = num("rent");
  const r = prorate({
    rent: Number.isNaN(rent) ? "" : rent,
    date: document.getElementById("date").value,
    mode: document.getElementById("mode").value,
    method: document.getElementById("method").value,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", r.amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const [y, m] = document.getElementById("date").value.split("-");
  const rows = [
    ["Days charged", `${r.days} of ${r.daysInMonth} days in ${MONTHS[+m - 1]} ${y}${r.leapYear && +m === 2 ? " (leap year)" : ""}`],
    ["Daily rate", `${usd(r.daily, 4)} per day`],
    ["Rest of the month's rent", usd(r.remainder)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.fullMonth) html += `<p class="small">A full month is charged the full rent.</p>`;
  else if (r.capped) html += `<p class="small">The daily rate times the days came to ${usd(r.raw)}, which is more than a full month, so the charge is capped at one month's rent.</p>`;
  setHTML("r-detail", html);
}

live(form, update);
