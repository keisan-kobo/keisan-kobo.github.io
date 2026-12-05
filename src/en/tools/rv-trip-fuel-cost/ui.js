import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { tripCost, towingExtra, money } from "./calc.js";

const form = $("#calc-form");

function update() {
  const round = $("#trip").value === "round";
  const t = tripCost({
    miles: num("miles"),
    roundTrip: round,
    mpg: num("mpg"),
    pricePerGal: num("gas"),
    towingLossPct: Number.isNaN(num("tow")) ? 0 : num("tow"),
    nights: Number.isNaN(num("nights")) ? 0 : num("nights"),
    campPerNight: Number.isNaN(num("camp")) ? 0 : num("camp"),
  });
  if (!t.ok) {
    setText("r-fuel", "—");
    setHTML("r-detail", "Enter a distance and an MPG above 0, a fuel price, and a towing loss below 100%.");
    setText("r-total", "—");
    setHTML("r-total-detail", "");
    return;
  }
  setText("r-fuel", money(t.fuelCost));
  const extra = towingExtra(t, num("miles"), round, num("mpg"), num("gas"));
  const extraRow = extra > 0.005 ? `<dt>Extra from towing</dt><dd>${money(extra)}</dd>` : "";
  setHTML(
    "r-detail",
    `<dl><dt>Miles driven</dt><dd>${fmt(t.driven)}</dd><dt>Fuel</dt><dd>${fmt(t.gallons, 1)} gallons at ${fmt(t.effMpg, 1)} MPG</dd><dt>Fuel per mile</dt><dd>${money(t.fuelPerMile, 3)}</dd>${extraRow}</dl><p class="note">Estimate. Assumes a steady average MPG for the whole trip.</p>`
  );
  setText("r-total", money(t.total));
  setHTML(
    "r-total-detail",
    `<dl><dt>Fuel</dt><dd>${money(t.fuelCost)}</dd><dt>Campground</dt><dd>${money(t.campCost)}</dd></dl>`
  );
}

live(form, update);
