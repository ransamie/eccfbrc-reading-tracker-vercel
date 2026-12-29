"use client";

import { QUOTE_TEMPLATE_BACKGROUND, parseCustomColor } from "./template";

// The original template brush/sky hue. Recoloring rotates blue/cyan pixels by
// the difference between this hue and the chosen color while preserving each
// pixel's saturation/lightness — so the painted texture stays intact and white
// artwork/text remains white.
const BASE_HUE_DEG = 193;

// The club logo (white badge + original teal wordmark) sits on the top-left
// sky. Keep those pixels exactly as supplied so the brand identity stays
// consistent on every color theme. Coordinates are in 1600x1600 template space.
const LOGO_BADGE = { cx: 152.5, cy: 133.5, r: 66 };
const LOGO_WORDMARK = { left: 240, right: 612, top: 84, bottom: 190 };
const completed = new Map();
const pending = new Map();
let basePixelsPromise = null;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Returns 1 where the original logo pixel should be preserved, 0 where the
// theme recoloring applies, and a feathered value along antialiased edges.
function logoMaskAlpha(x, y, r, g, b) {
  if (x >= 80 && x <= 225 && y >= 61 && y <= 206) {
    const dx = x - LOGO_BADGE.cx;
    const dy = y - LOGO_BADGE.cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= LOGO_BADGE.r - 1) return 1;
    if (dist < LOGO_BADGE.r + 1.5) {
      return 1 - smoothstep(LOGO_BADGE.r - 1, LOGO_BADGE.r + 1.5, dist);
    }
  }
  if (
    x >= LOGO_WORDMARK.left && x <= LOGO_WORDMARK.right &&
    y >= LOGO_WORDMARK.top && y <= LOGO_WORDMARK.bottom
  ) {
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luma < 205) {
      return 1 - smoothstep(125, 205, luma);
    }
  }
  return 0;
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

function hueToRgb(p, q, t) {
  let value = t;
  if (value < 0) value += 1;
  if (value > 1) value -= 1;
  if (value < 1 / 6) return p + (q - p) * 6 * value;
  if (value < 1 / 2) return q;
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    hueToRgb(p, q, h + 1 / 3) * 255,
    hueToRgb(p, q, h) * 255,
    hueToRgb(p, q, h - 1 / 3) * 255,
  ];
}

export function hexToHueDeg(hex) {
  const value = String(hex || "").replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) return BASE_HUE_DEG;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return rgbToHsl(r, g, b)[0] * 360;
}

function loadBasePixels() {
  if (typeof document === "undefined") {
    return Promise.reject(new Error("Custom colors require a browser canvas."));
  }
  if (!basePixelsPromise) {
    basePixelsPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          resolve({
            width: canvas.width,
            height: canvas.height,
            data: imageData.data,
          });
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = () => reject(new Error("Could not load the Quote To Devote template."));
      img.src = QUOTE_TEMPLATE_BACKGROUND;
    });
  }
  return basePixelsPromise;
}

async function generateRecoloredTemplate(color) {
  const base = await loadBasePixels();
  const { width, height, data } = base;
  const src = data;
  const out = new Uint8ClampedArray(src.length);
  const delta = (hexToHueDeg(color) - BASE_HUE_DEG) / 360;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = src[i];
      const g = src[i + 1];
      const b = src[i + 2];
      const a = src[i + 3];
      const logoAlpha = logoMaskAlpha(x, y, r, g, b);
      if (logoAlpha >= 1) {
        out[i] = r;
        out[i + 1] = g;
        out[i + 2] = b;
        out[i + 3] = a;
        continue;
      }

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      let nr = r;
      let ng = g;
      let nb = b;

      if (max !== min) {
        let [h, s, l] = rgbToHsl(r, g, b);
        if (s > 0.015) {
          h = (h + delta + 1) % 1;
          const rgb = hslToRgb(h, s, l);
          nr = rgb[0];
          ng = rgb[1];
          nb = rgb[2];
        }
      }

      if (logoAlpha > 0) {
        // Feather the original logo over the recolored pixel at its edge.
        nr = nr * (1 - logoAlpha) + r * logoAlpha;
        ng = ng * (1 - logoAlpha) + g * logoAlpha;
        nb = nb * (1 - logoAlpha) + b * logoAlpha;
      }
      out[i] = Math.round(nr);
      out[i + 1] = Math.round(ng);
      out[i + 2] = Math.round(nb);
      out[i + 3] = a;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const imageData = ctx.createImageData(width, height);
  imageData.data.set(out);
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.92);
}

export function getCachedQuoteTemplate(paletteId) {
  const color = parseCustomColor(paletteId);
  if (!color) return null;
  return completed.get(color) || null;
}

// Resolves to a data URL for a custom color, or null for a preset (presets use
// pre-generated static artwork URLs).
export function ensureQuoteTemplate(paletteId) {
  const color = parseCustomColor(paletteId);
  if (!color) return Promise.resolve(null);
  if (completed.has(color)) return Promise.resolve(completed.get(color));
  if (pending.has(color)) return pending.get(color);

  const job = generateRecoloredTemplate(color)
    .then(url => {
      completed.set(color, url);
      pending.delete(color);
      return url;
    })
    .catch(error => {
      pending.delete(color);
      throw error;
    });
  pending.set(color, job);
  return job;
}
