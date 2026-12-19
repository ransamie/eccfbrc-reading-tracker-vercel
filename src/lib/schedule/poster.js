// Turns a reading day into the lines drawn inside a poster card, and decides
// which card gets the blue accent. Mirrors the house style of the human-made
// rounds: single-book days split book / range, multi-book days stay compact.

const MAX_COMPACT_CHARS = 18;

export function formatSegmentRange(seg, { spaced }) {
  const dash = spaced ? " \u2013 " : "\u2013";
  if (seg.start === seg.end) return String(seg.start);
  return `${seg.start}${dash}${seg.end}`;
}

export function formatSegment(seg, { spaced = false } = {}) {
  return `${seg.book} ${formatSegmentRange(seg, { spaced })}`;
}

/**
 * Build the text block for one day card.
 * @returns {{ dayLabel: string, lines: string[], fontSize: number }}
 */
export function buildCardContent(day, { cardWidth, cardHeight, baseFontSize = 46, padding = 24 } = {}) {
  const segments = day.segments || [];
  const lines = [];

  if (segments.length <= 1) {
    const seg = segments[0];
    if (seg) {
      lines.push(seg.book);
      lines.push(formatSegmentRange(seg, { spaced: true }));
    }
  } else {
    for (const seg of segments) {
      const compact = formatSegment(seg, { spaced: false });
      if (compact.length <= MAX_COMPACT_CHARS) {
        lines.push(compact);
      } else {
        lines.push(seg.book);
        lines.push(formatSegmentRange(seg, { spaced: true }));
      }
    }
  }

  const usableWidth = Math.max(120, cardWidth - padding * 2);
  const usableHeight = Math.max(80, cardHeight - padding * 2);
  const maxChars = Math.max(1, ...lines.map(l => l.length));
  const dayLabel = `Day ${day.day}`;

  const tiers = [46, 42, 38, 34, 30, 26].map(t => (t * baseFontSize) / 46);
  let fontSize = tiers[tiers.length - 1];
  for (const tier of tiers) {
    const labelSize = Math.max(14, tier * 0.66);
    const neededWidth = maxChars * tier * 0.56;
    const neededHeight = labelSize + lines.length * tier * 1.12 + 8;
    if (neededWidth <= usableWidth && neededHeight <= usableHeight) {
      fontSize = tier;
      break;
    }
  }

  return { dayLabel, lines, fontSize };
}

/** 1-based slot index -> card colour. Checkerboard, with the lone final card in the accent colour (as in the human template). */
export function cardColorForSlot(slotIndex, totalCards, { mode = "checker", blue = "#37A6D5", black = "#000000" } = {}) {
  if (mode === "solid") return blue;
  if (mode === "alternate-rows") {
    const row = Math.floor((slotIndex - 1) / 3);
    return row % 2 === 0 ? blue : black;
  }
  const rowLength = rowChunkLength(slotIndex, totalCards);
  if (rowLength === 1) return blue;
  return slotIndex % 2 === 1 ? blue : black;
}

function rowChunkLength(slotIndex, totalCards) {
  const row = Math.floor((slotIndex - 1) / 3);
  const rowStart = row * 3;
  return Math.min(3, totalCards - rowStart);
}

/** Splits cards into rows of at most three. */
export function chunkCards(items, size = 3) {
  const rows = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}
