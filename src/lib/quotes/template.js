// Shared design tokens and helpers for the Quote To Devote studio.

export const QUOTE_PALETTES = [
  {
    id: "sky",
    label: "Sky",
    skyTop: "#b8dff8",
    skyMid: "#dff2ff",
    skyBottom: "#f8fcff",
    sun: "#ffffff",
    cloud: "#ffffff",
    cloudOpacity: 0.72,
    brush: "#0f9b9b",
    brushDark: "#0b7c82",
    brushLight: "#5ed4cc",
    accent: "#0d8a8a",
    ink: "#12324a",
    pillText: "#0b5f6b",
    frame: "#ffffff",
    quoteMark: "#0f9b9b",
    swatch: ["#b8dff8", "#0f9b9b", "#12324a"],
  },
  {
    id: "dawn",
    label: "Dawn",
    skyTop: "#ffd9c2",
    skyMid: "#ffeedf",
    skyBottom: "#fffaf5",
    sun: "#fff7d6",
    cloud: "#ffffff",
    cloudOpacity: 0.7,
    brush: "#e07a5f",
    brushDark: "#c25f47",
    brushLight: "#f4b199",
    accent: "#c25f47",
    ink: "#4a2418",
    pillText: "#9a3f2c",
    frame: "#fffdfb",
    quoteMark: "#e07a5f",
    swatch: ["#ffd9c2", "#e07a5f", "#4a2418"],
  },
  {
    id: "mint",
    label: "Mint",
    skyTop: "#c8f0e4",
    skyMid: "#e8fbf4",
    skyBottom: "#f9fffd",
    sun: "#ffffff",
    cloud: "#ffffff",
    cloudOpacity: 0.72,
    brush: "#0f9d7a",
    brushDark: "#0a7c60",
    brushLight: "#6ee0bf",
    accent: "#0a8067",
    ink: "#123b34",
    pillText: "#0a6654",
    frame: "#ffffff",
    quoteMark: "#0f9d7a",
    swatch: ["#c8f0e4", "#0f9d7a", "#123b34"],
  },
  {
    id: "lilac",
    label: "Lilac",
    skyTop: "#dcd9fb",
    skyMid: "#f0eeff",
    skyBottom: "#fbfaff",
    sun: "#fff8ff",
    cloud: "#ffffff",
    cloudOpacity: 0.7,
    brush: "#7c6bd6",
    brushDark: "#6150bd",
    brushLight: "#b9aef3",
    accent: "#6553c4",
    ink: "#29234d",
    pillText: "#4d3da8",
    frame: "#ffffff",
    quoteMark: "#7c6bd6",
    swatch: ["#dcd9fb", "#7c6bd6", "#29234d"],
  },
];

export const OUTPUT_PRESETS = [
  { id: "standard", label: "Standard", width: 1080 },
  { id: "high", label: "High-resolution", width: 2160 },
];

export const DEFAULT_QUOTE_DESIGN = {
  paletteId: "sky",
  fontScale: 1,
  showReference: true,
  outputId: "standard",
};

export const SAMPLE_QUOTE = {
  text: "Trust in the Lord with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.",
  reference: "Proverbs 3:5–6",
  author: "",
  category: "Faith",
  edition: "",
};

export function getQuotePalette(id) {
  return QUOTE_PALETTES.find(p => p.id === id) || QUOTE_PALETTES[0];
}

export function getOutputPreset(id) {
  return OUTPUT_PRESETS.find(o => o.id === id) || OUTPUT_PRESETS[0];
}

// The card frame adds the oversized quotation marks, so longer passages step
// down automatically to stay inside the white frame.
export function quoteFontSizeEm(text) {
  const len = String(text || "").trim().length;
  if (len <= 75) return 2.75;
  if (len <= 120) return 2.45;
  if (len <= 175) return 2.2;
  if (len <= 240) return 1.95;
  if (len <= 320) return 1.72;
  if (len <= 420) return 1.5;
  if (len <= 560) return 1.32;
  return 1.16;
}

export function formatQuoteAttribution(quote) {
  const parts = [quote?.author, quote?.reference].map(v => String(v || "").trim()).filter(Boolean);
  return parts.join(" • ");
}

export function slugifyQuote(text) {
  return String(text || "quote-to-devote")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "quote-to-devote";
}
