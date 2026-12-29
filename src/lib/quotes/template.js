// Shared design tokens and helpers for the Quote To Devote studio.

export const QUOTE_TEMPLATE_BACKGROUND = "/quotes/quote-template.jpg";

// The supplied artwork is the exact, locked design. Kept as a single-entry
// list so saved quotes remain compatible with the existing Palette_ID field.
export const QUOTE_PALETTES = [
  {
    id: "template",
    label: "Exact template",
    background: QUOTE_TEMPLATE_BACKGROUND,
    swatch: ["#bfe6fb", "#0d9fb5", "#ffffff"],
  },
];

export const OUTPUT_PRESETS = [
  { id: "standard", label: "Standard", width: 1600 },
  { id: "high", label: "High-resolution", width: 2160 },
];

export const DEFAULT_QUOTE_DESIGN = {
  paletteId: "template",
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

// Starting text size for the template's empty quote area. The card also
// auto-fits the rendered text so long passages always stay inside the frame.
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
