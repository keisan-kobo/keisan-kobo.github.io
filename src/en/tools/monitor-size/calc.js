// US edition of the monitor size calculator (inches first, cm second).
// Math is shared with the Japanese tool (src/tools/monitor-size/calc.js); this file adds English labels and inch output.
// Pure functions: importable from Node and the browser.
import { CM_PER_INCH, DIAG_MIN_INCH, DIAG_MAX_INCH, screenSize, pixelDensity, ratioOfResolution, inchToCm, cmToInch, diagFromWidthCm } from "../../../tools/monitor-size/calc.js";

export { CM_PER_INCH, DIAG_MIN_INCH, DIAG_MAX_INCH, screenSize, pixelDensity, ratioOfResolution, inchToCm, cmToInch, diagFromWidthCm };

// OSHA Computer Workstations eTool, Monitors: preferred viewing distance 20 to 40 inches (50 to 100 cm), eye to screen.
export const VIEW_DISTANCE_INCH = [20, 40];

export const ASPECTS = [
  { key: "16:9", label: "16:9 (standard widescreen)", a: 16, b: 9 },
  { key: "16:10", label: "16:10", a: 16, b: 10 },
  { key: "21:9", label: "21:9 (ultrawide)", a: 21, b: 9 },
  { key: "32:9", label: "32:9 (super ultrawide)", a: 32, b: 9 },
  { key: "4:3", label: "4:3", a: 4, b: 3 },
];

/** Screen size in inches as well as cm. Same validity rules as screenSize. */
export function screenSizeInches(diagInch, a, b) {
  const s = screenSize(diagInch, a, b);
  if (!s.valid) return { ...s, widthIn: NaN, heightIn: NaN };
  return { ...s, widthIn: Math.round((s.widthCm / CM_PER_INCH) * 1e6) / 1e6, heightIn: Math.round((s.heightCm / CM_PER_INCH) * 1e6) / 1e6 };
}
