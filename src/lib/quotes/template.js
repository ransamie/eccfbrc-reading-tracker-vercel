// Shared design tokens and helpers for the Quote To Devote studio.

export const QUOTE_TEMPLATE_BACKGROUND = "/quotes/quote-template.jpg";

// Each preset is the exact supplied template artwork, recolored as a whole so
// the painted sky, brush stroke, frame, logo, and club pill keep their layout
// and texture while taking on a new color theme.
export const QUOTE_PALETTES = [
  {
    id: "template",
    label: "Original",
    background: QUOTE_TEMPLATE_BACKGROUND,
    swatch: ["#bfe6fb", "#118db2"],
  },
  {
    id: "ocean",
    label: "Ocean",
    background: "/quotes/quote-template-ocean.jpg",
    swatch: ["#c9e4fb", "#1478b8"],
  },
  {
    id: "royal",
    label: "Royal",
    background: "/quotes/quote-template-royal.jpg",
    swatch: ["#d3dbfb", "#274bb8"],
  },
  {
    id: "indigo",
    label: "Indigo",
    background: "/quotes/quote-template-indigo.jpg",
    swatch: ["#d6d0fb", "#3a2fb5"],
  },
  {
    id: "purple",
    label: "Purple",
    background: "/quotes/quote-template-purple.jpg",
    swatch: ["#e6d5fb", "#7a2fb5"],
  },
  {
    id: "rose",
    label: "Rose",
    background: "/quotes/quote-template-rose.jpg",
    swatch: ["#fbd5e4", "#b52f6f"],
  },
  {
    id: "coral",
    label: "Coral",
    background: "/quotes/quote-template-coral.jpg",
    swatch: ["#fbd9cf", "#bf3f24"],
  },
  {
    id: "gold",
    label: "Gold",
    background: "/quotes/quote-template-gold.jpg",
    swatch: ["#fbf0c9", "#b57a14"],
  },
  {
    id: "emerald",
    label: "Emerald",
    background: "/quotes/quote-template-emerald.jpg",
    swatch: ["#cffbe7", "#12936a"],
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

const CUSTOM_PALETTE_PREFIX = "custom:";

export function parseCustomColor(id) {
  if (typeof id !== "string" || !id.startsWith(CUSTOM_PALETTE_PREFIX)) return null;
  const raw = id.slice(CUSTOM_PALETTE_PREFIX.length).trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(raw) ? raw : null;
}

export function normalizeQuotePaletteId(id) {
  const custom = parseCustomColor(id);
  if (custom) return `${CUSTOM_PALETTE_PREFIX}${custom}`;
  return (QUOTE_PALETTES.find(p => p.id === id) || QUOTE_PALETTES[0]).id;
}

export function getQuotePalette(id) {
  const custom = parseCustomColor(id);
  if (custom) {
    return {
      id: `${CUSTOM_PALETTE_PREFIX}${custom}`,
      label: "Custom",
      customColor: custom,
      background: QUOTE_TEMPLATE_BACKGROUND,
      swatch: [custom, "#ffffff"],
    };
  }
  return QUOTE_PALETTES.find(p => p.id === id) || QUOTE_PALETTES[0];
}

export function getOutputPreset(id) {
  return OUTPUT_PRESETS.find(o => o.id === id) || OUTPUT_PRESETS[0];
}

// Starting text size for the template's empty quote area using the Caveat
// script face. The card auto-fits from here so longer passages stay inside
// the frame between "To Devote" and the club pill.
export function quoteFontSizeEm(text) {
  const len = String(text || "").trim().length;
  if (len <= 110) return 4.1;
  if (len <= 170) return 3.35;
  if (len <= 240) return 2.7;
  if (len <= 340) return 2.15;
  if (len <= 480) return 1.7;
  if (len <= 640) return 1.4;
  return 1.18;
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
