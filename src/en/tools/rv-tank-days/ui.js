import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { tanksSummary, formatDays } from "./calc.js";

const form = $("#calc-form");
const NAMES = { fresh: "Fresh (runs out)", gray: "Gray (fills up)", black: "Black (fills up)" };
const SHORT = { fresh: "fresh water tank", gray: "gray tank", black: "black tank" };

function update() {
  const s = tanksSummary({
    tanks: {
      fresh: { capacity: num("c-fresh"), perPerson: num("u-fresh") },
      gray: { capacity: num("c-gray"), perPerson: num("u-gray") },
      black: { capacity: num("c-black"), perPerson: num("u-black") },
    },
    usableShare: num("usable") / 100,
    people: num("people"),
  });
  if (!s.ok) {
    setText("r-days", "—");
    setHTML("r-detail", "Enter at least one tank size above 0 with its daily amount above 0, the number of people, and a usable share of 1 to 100%.");
    setHTML("by-tank", `<tr><td colspan="4">Enter the values above to see each tank.</td></tr>`);
    return;
  }
  setText("r-days", fmt(s.days, 1));
  const verb = s.limiting === "fresh" ? "runs out" : "fills up";
  setHTML(
    "r-detail",
    `<dl><dt>About</dt><dd>${formatDays(s.days)}</dd><dt>Limiting tank</dt><dd>The ${SHORT[s.limiting]} ${verb} first</dd></dl><p class="note">Estimate from the amounts you entered. Refill or dump before then.</p>`
  );
  setHTML(
    "by-tank",
    s.rows
      .map((r) => {
        if (!r.ok) return `<tr><td>${NAMES[r.key]}</td><td class="num">—</td><td class="num">—</td><td class="num">—</td></tr>`;
        const mark = r.key === s.limiting ? " (first)" : "";
        return `<tr><td>${NAMES[r.key]}</td><td class="num">${fmt(r.usable, 1)}</td><td class="num">${fmt(r.perDay, 1)}</td><td class="num">${fmt(r.days, 1)}${mark}</td></tr>`;
      })
      .join("")
  );
}

live(form, update);
