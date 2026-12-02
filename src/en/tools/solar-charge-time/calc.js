// US edition of the solar charge time calculator.
// The math is shared with the Japanese tool (src/tools/solar-charge-time/calc.js);
// this file adds English labels and US peak sun hour examples. Pure functions: importable from Node and the browser.
import {
  DEFAULT_LOSS,
  combinedCoef,
  chargeAmountWh,
  solarPower,
  chargeHours,
  dailyEnergyWh,
  chargeDays,
} from "../../../tools/solar-charge-time/calc.js";

export { DEFAULT_LOSS, combinedCoef, chargeAmountWh, solarPower, chargeHours, dailyEnergyWh, chargeDays };

// Same factors as the Japanese tool, English labels. Cloudy: BLUETTI says 10-30% of full sun, so 20% is used.
export const WEATHER = [
  { key: "sunny", label: "Sunny (strong midday sun)", factor: 1 },
  { key: "cloudy", label: "Cloudy (10-30% of sunny; 20% used)", factor: 0.2 },
];

// BLUETTI: poor orientation or lying flat loses 20-40%; 30% is used.
export const ORIENTATION = [
  { key: "good", label: "Aimed at the sun, tilt adjusted", factor: 1 },
  { key: "poor", label: "Poor angle or flat on the ground (30% less)", factor: 0.7 },
];

// Rough, rounded yearly-average peak sun hours (h/day) by US region, for a tilted panel.
// These are round-number guides taken from the ranges published by BLUETTI and PVWatts-based calculators
// (Phoenix about 6.5, Chicago about 4, Seattle about 3.5, Sun Belt 6+, Texas/Florida 4.5-5.5). Not an official table.
// Winter is lower and summer higher; use PVWatts for an exact figure at an address.
export const REGIONS = [
  { key: "southwest", label: "Southwest (AZ, NM, NV): about 6 h", v: 6 },
  { key: "southeast", label: "Southeast and Texas: about 5 h", v: 5 },
  { key: "midwest", label: "Midwest and Great Lakes: about 4 h", v: 4 },
  { key: "northeast", label: "Northeast: about 4 h", v: 4 },
  { key: "pnw", label: "Pacific Northwest: about 3.5 h", v: 3.5 },
];

export const DEFAULT_PSH = 4;
