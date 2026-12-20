// US edition of the mAh to Wh converter and carry-on check.
// Math and boundary handling are shared with the Japanese tool (src/tools/mah-wh/calc.js);
// this file only adds English labels and notes. Pure functions: importable from Node and the browser.
import { DEFAULT_VOLTAGE, mahToWh, whToMah, flightCategory, QUICK_MAH, displayDigits } from "../../../tools/mah-wh/calc.js";

export { DEFAULT_VOLTAGE, mahToWh, whToMah, flightCategory, QUICK_MAH, displayDigits };

export const CATEGORY_LABEL = {
  ok100: "100 Wh or less",
  ok160: "Over 100 Wh, up to 160 Wh",
  over160: "Over 160 Wh",
};

export const CATEGORY_NOTE = {
  ok100: "Generally allowed in the cabin without airline approval under FAA rules. Spare batteries and power banks go in carry-on only, never checked bags.",
  ok160: "Needs approval from the airline. FAA rules allow up to two spare batteries in this range per person, in carry-on only. From January 1, 2027, some airlines, including some in Japan, limit power banks to 100 Wh or less, so check with your airline.",
  over160: "Not allowed on passenger aircraft under these rules.",
};
