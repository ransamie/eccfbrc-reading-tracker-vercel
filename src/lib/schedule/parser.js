import { BOOK_ALIASES, BOOK_BY_NAME } from "./books";

// ---------------------------------------------------------------------------
// Text normalization
// ---------------------------------------------------------------------------

// One canonical text form for parsing. All positions used below refer to this
// normalized string.
export function normalizeScheduleText(input) {
  let s = String(input || "").replace(/\r\n?/g, "\n");
  s = s.replace(/(\d)\s*-\s*(\d)/g, "$1\u2013$2"); // ASCII hyphen between numbers -> en dash
  s = s.replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, "\u2013"); // all dashes -> en dash
  s = s.replace(/\u00a0/g, " ");
  s = s.replace(/\bIII\b/g, "3").replace(/\bII\b/g, "2").replace(/\bI\b/g, "1");
  s = s.replace(/\bFirst\b/g, "1").replace(/\bSecond\b/g, "2").replace(/\bThird\b/g, "3");
  s = s.replace(/\b1st\b/g, "1").replace(/\b2nd\b/g, "2").replace(/\b3rd\b/g, "3");
  s = s.replace(/\bPsalm\b/g, "Psalms");
  s = s.replace(/\bSong of Songs\b/g, "Song of Solomon");
  s = s.replace(/\bCanticles\b/g, "Song of Solomon");
  s = s.replace(/\.(?=\s|$)/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

// ---------------------------------------------------------------------------
// Reading segments
// ---------------------------------------------------------------------------

const ALIASES_LONGEST_FIRST = [...BOOK_ALIASES].sort((a, b) => b.alias.length - a.alias.length);

function matchBookAt(text, pos) {
  const lowered = text.slice(pos).toLowerCase();
  for (const { alias, book } of ALIASES_LONGEST_FIRST) {
    if (!lowered.startsWith(alias)) continue;
    const after = lowered[alias.length];
    if (after === undefined || after === " " || after === "," || after === "\u2013") {
      return { book, length: alias.length };
    }
  }
  return null;
}

function parseChapterSpec(text, pos, book, expectedNextDay) {
  const m = /^(\d{1,4})(?:\s*\u2013\s*(\d{1,4}))?/.exec(text.slice(pos));
  if (!m) return null;

  let start = Number(m[1]);
  let end = m[2] ? Number(m[2]) : start;
  let length = m[0].length;

  // Some PDFs glue the next day number onto the last chapter of a reading,
  // e.g. "2 Thessalonians 2" + "64" extracts as "2 Thessalonians 264".
  // When the number is impossible for this book and its tail is exactly the
  // next day, split it: chapter = prefix, remainder = next day marker.
  if (expectedNextDay && !m[2] && start > book.chapters) {
    const dayStr = String(expectedNextDay);
    const digits = m[1];
    if (digits.length > dayStr.length && digits.endsWith(dayStr)) {
      const prefix = Number(digits.slice(0, -dayStr.length));
      if (prefix >= 1 && prefix <= book.chapters) {
        start = prefix;
        end = prefix;
        length = digits.length - dayStr.length;
      }
    }
  }

  return { start, end, length };
}

// Parse one or more comma-separated segments starting at `pos`.
export function parseReadingAt(text, pos, { expectedNextDay } = {}) {
  const segments = [];
  const errors = [];
  let cursor = pos;
  let guard = 0;

  while (guard++ < 32) {
    while (cursor < text.length && /[\s,]/.test(text[cursor])) cursor++;
    if (cursor >= text.length) break;

    const bookMatch = matchBookAt(text, cursor);
    if (!bookMatch) break;
    const book = bookMatch.book;
    cursor += bookMatch.length;

    while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
    const spec = parseChapterSpec(text, cursor, book, expectedNextDay);
    if (!spec) {
      errors.push(`Missing chapter after ${book.name}`);
      break;
    }
    cursor += spec.length;

    if (spec.start < 1 || spec.end > book.chapters || spec.start > spec.end) {
      errors.push(`${book.name} ${spec.start}\u2013${spec.end} is outside the book's ${book.chapters} chapters`);
    }
    segments.push({ book: book.name, start: spec.start, end: spec.end });

    // Continue only when the next meaningful character is a comma.
    let probe = cursor;
    while (probe < text.length && /\s/.test(text[probe])) probe++;
    if (text[probe] !== ",") break;
    cursor = probe + 1;
  }

  return { segments, errors, end: cursor };
}

export function parseReadingString(reading) {
  const text = normalizeScheduleText(reading);
  const { segments, errors, end } = parseReadingAt(text, 0);
  const leftover = text.slice(end).replace(/^[\s,]+/, "");
  if (leftover) errors.push(`Unexpected "${leftover.slice(0, 20)}"`);
  return { segments, errors };
}

export function formatReading(segments, { spaced = false } = {}) {
  const dash = spaced ? " \u2013 " : "\u2013";
  return segments
    .map(s => (s.start === s.end ? `${s.book} ${s.start}` : `${s.book} ${s.start}${dash}${s.end}`))
    .join(", ");
}

export function countChapters(segments) {
  return segments.reduce((sum, s) => sum + (s.end - s.start + 1), 0);
}

// ---------------------------------------------------------------------------
// Whole-plan parsing
// ---------------------------------------------------------------------------

const DAY_CANDIDATE = /(\d{1,3})(?=\s)/g;

export function parseScheduleText(input) {
  const text = normalizeScheduleText(input);
  const warnings = [];
  const candidates = [];

  DAY_CANDIDATE.lastIndex = 0;
  let m;
  while ((m = DAY_CANDIDATE.exec(text)) !== null) {
    const day = Number(m[1]);
    if (day < 1 || day > 999) continue;
    const { segments, errors, end } = parseReadingAt(text, m.index + m[0].length, { expectedNextDay: day + 1 });
    if (!segments.length) continue;
    candidates.push({ day, segments, errors, index: m.index });
    DAY_CANDIDATE.lastIndex = Math.max(DAY_CANDIDATE.lastIndex, end);
  }

  const byDay = new Map();
  for (const c of candidates) if (!byDay.has(c.day)) byDay.set(c.day, c);

  const days = [...byDay.keys()]
    .sort((a, b) => a - b)
    .map(n => {
      const c = byDay.get(n);
      return {
        day: n,
        reading: formatReading(c.segments),
        segments: c.segments,
        chapters: countChapters(c.segments),
        parseErrors: c.errors,
      };
    });

  for (let i = 1; i < days.length; i++) {
    if (days[i].day !== days[i - 1].day + 1) {
      warnings.push(`Day numbering jumps from ${days[i - 1].day} to ${days[i].day}`);
    }
  }
  if (days.length && days[0].day !== 1) warnings.push(`Plan starts at day ${days[0].day}, not day 1`);
  for (const d of days) {
    if (d.parseErrors.length) warnings.push(`Day ${d.day}: ${d.parseErrors.join("; ")}`);
  }

  const roundsTable = parseRoundsTable(text);
  const meta = parsePlanMeta(text);

  return { days, roundsTable, meta, warnings, text };
}

export function parseRoundsTable(text) {
  const normalized = normalizeScheduleText(text);
  const rounds = [];
  const re = /Round\s+(\d{1,2})\s*:?\s*Days?\s+(\d{1,3})\s*\u2013\s*(\d{1,3})/gi;
  let m;
  while ((m = re.exec(normalized)) !== null) {
    rounds.push({ number: Number(m[1]), startDay: Number(m[2]), endDay: Number(m[3]) });
  }
  return rounds.sort((a, b) => a.number - b.number);
}

export function parsePlanMeta(text) {
  const normalized = normalizeScheduleText(text);
  const days = normalized.match(/(\d{2,3})\s+Days\b/i);
  const chapters = normalized.match(/([\d,]{3,6})\s+Chapters\b/i);
  const arrow = normalized.indexOf("\u2192");
  return {
    claimedDays: days ? Number(days[1]) : null,
    claimedChapters: chapters ? Number(chapters[1].replace(/,/g, "")) : null,
    rangeText: arrow >= 0 ? normalized.slice(Math.max(0, arrow - 24), arrow + 24).trim() : null,
  };
}

// ---------------------------------------------------------------------------
// Editable single-day helper
// ---------------------------------------------------------------------------

export function updateDayReading(plan, dayNumber, reading) {
  const parsed = parseReadingString(reading);
  return {
    ...plan,
    days: plan.days.map(d =>
      d.day === dayNumber
        ? {
            ...d,
            reading: formatReading(parsed.segments),
            segments: parsed.segments,
            chapters: countChapters(parsed.segments),
            parseErrors: parsed.errors,
          }
        : d
    ),
  };
}

export function getBook(name) {
  return BOOK_BY_NAME.get(name) || null;
}
