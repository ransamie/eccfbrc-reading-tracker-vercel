import { BOOKS, CANON_CHAPTERS, TOTAL_CHAPTERS, chapterKey } from "./books";

// Validates that a parsed plan forms a continuous, gap-free run of chapters
// and cross-checks it against the metadata printed in the source PDF.
export function validatePlan(plan, { totalDaysClaim, totalChaptersClaim } = {}) {
  const errors = [];
  const warnings = [];
  const days = plan?.days || [];

  if (!days.length) {
    return { ok: false, errors: ["No reading days were detected."], warnings, stats: emptyStats() };
  }

  const keys = [];
  const seen = new Map();
  for (const day of days) {
    if (!day.segments?.length) {
      errors.push(`Day ${day.day} has no reading.`);
      continue;
    }
    for (const seg of day.segments) {
      const book = BOOKS.find(b => b.name === seg.book);
      if (!book) {
        errors.push(`Day ${day.day}: unknown book "${seg.book}".`);
        continue;
      }
      const bookIndex = BOOKS.indexOf(book);
      for (let ch = seg.start; ch <= seg.end; ch++) {
        const key = chapterKey(bookIndex, ch);
        if (seen.has(key)) {
          errors.push(`${seg.book} ${ch} appears twice (day ${seen.get(key)} and day ${day.day}).`);
        } else {
          seen.set(key, day.day);
        }
        keys.push(key);
      }
    }
  }

  for (let i = 1; i < keys.length; i++) {
    if (keys[i] < keys[i - 1]) {
      errors.push(`Readings go backwards at position ${i + 1} (${refFromKey(keys[i])} after ${refFromKey(keys[i - 1])}).`);
      break;
    }
  }

  // Gap-free coverage between the first and last chapter of the plan.
  const flat = CANON_CHAPTERS.map((c, i) => ({ ...c, key: chapterKey(c.bookIndex, c.chapter), flatIndex: i }));
  const first = flat.findIndex(c => c.key === keys[0]);
  const last = flat.findIndex(c => c.key === keys[keys.length - 1]);
  if (first >= 0 && last >= first) {
    const expected = flat.slice(first, last + 1);
    const missing = expected.filter(c => !seen.has(c.key));
    if (missing.length) {
      const preview = missing.slice(0, 4).map(c => `${c.book} ${c.chapter}`).join(", ");
      errors.push(`${missing.length} chapter${missing.length === 1 ? "" : "s"} missing between ${expected[0].book} 1 and ${expected.at(-1).book} ${expected.at(-1).chapter}: ${preview}${missing.length > 4 ? "\u2026" : ""}`);
    }
  }

  const firstChapter = flat.find(c => c.key === keys[0]);
  const lastChapter = flat.find(c => c.key === keys[keys.length - 1]);
  const coversFullBible = firstChapter?.flatIndex === 0 && lastChapter?.flatIndex === TOTAL_CHAPTERS - 1;

  // Metadata cross-checks
  const claimedDays = totalDaysClaim ?? plan.meta?.claimedDays;
  const claimedChapters = totalChaptersClaim ?? plan.meta?.claimedChapters;
  if (claimedDays && claimedDays !== days.length) {
    warnings.push(`PDF says ${claimedDays} days; parsed ${days.length}.`);
  }
  if (claimedChapters && claimedChapters !== seen.size) {
    warnings.push(`PDF says ${claimedChapters} chapters; parsed ${seen.size}.`);
  }
  if (plan.roundsTable?.length) {
    const lastRound = plan.roundsTable.at(-1);
    const maxDay = days.at(-1).day;
    if (lastRound && lastRound.endDay < maxDay) {
      warnings.push(`Rounds table ends at day ${lastRound.endDay}, but the plan has day ${maxDay}.`);
    }
  }

  const chapterCounts = days.map(d => d.chapters);
  const mode = chapterCounts.reduce((acc, n) => {
    acc[n] = (acc[n] || 0) + 1;
    return acc;
  }, {});
  const typical = Number(Object.entries(mode).sort((a, b) => b[1] - a[1])[0]?.[0] || 0);
  for (const d of days) {
    if (typical && Math.abs(d.chapters - typical) > 1) {
      warnings.push(`Day ${d.day} has ${d.chapters} chapters (typical is ${typical}).`);
    }
  }

  const stats = {
    days: days.length,
    chapters: seen.size,
    rounds: plan.rounds?.length || 0,
    books: new Set([...seen.keys()].map(k => Math.floor(k / 1000))).size,
    firstRef: firstChapter ? `${firstChapter.book} ${firstChapter.chapter}` : null,
    lastRef: lastChapter ? `${lastChapter.book} ${lastChapter.chapter}` : null,
    coversFullBible,
    coversNewTestamentOnly: firstChapter?.bookIndex >= 39,
    totalCanonChapters: TOTAL_CHAPTERS,
  };

  return { ok: errors.length === 0, errors, warnings, stats };
}

function refFromKey(key) {
  const book = BOOKS[Math.floor(key / 1000)];
  const chapter = key % 1000;
  return book ? `${book.name} ${chapter}` : `chapter ${key}`;
}

function emptyStats() {
  return { days: 0, chapters: 0, rounds: 0, books: 0, firstRef: null, lastRef: null, coversFullBible: false, coversNewTestamentOnly: false, totalCanonChapters: TOTAL_CHAPTERS };
}
