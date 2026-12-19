// Design tokens measured directly from the club's master template
// (public/schedule/template-raw.png, 3375 x 4219 px). Values are stored as
// ratios so posters can be rendered at any output size without drift.

export const TEMPLATE = {
  name: "ECCF Classic",
  sourceWidth: 3375,
  sourceHeight: 4219,
  aspect: 3375 / 4219, // 0.8 -> 4:5 portrait
  colors: {
    blue: "#37A6D5",
    black: "#000000",
    text: "#FFFFFF",
  },
  card: {
    xRatios: [276 / 3375, 1284 / 3375, 2292 / 3375],
    yRatios: [1231 / 4219, 1864 / 4219, 2498 / 4219],
    tenthYRatio: 3137 / 4219,
    widthRatio: 889 / 3375,
    heightRatio: 587 / 4219,
  },
  title: {
    // Empty band between the logo and the first row of cards.
    topRatio: 0.205,
    sizeRatio: 0.048, // of poster width
    letterSpacing: "-0.02em",
  },
  cardText: {
    paddingRatio: 0.015, // of poster width
    daySizeRatio: 0.0185, // of poster width
    lineHeight: 1.12,
  },
};

export const OUTPUT_PRESETS = [
  { id: "social", label: "Social post (4:5)", width: 1600, height: 2000 },
  { id: "hd", label: "HD (4:5)", width: 2000, height: 2500 },
  { id: "print", label: "Print (300 DPI)", width: 2400, height: 3000 },
];

export function posterHeight(width) {
  return Math.round(width / TEMPLATE.aspect);
}
