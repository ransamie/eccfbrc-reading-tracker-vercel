import { BOOKS, CANON_CHAPTERS } from "./books";
import { formatReading } from "./parser";
import { buildRounds } from "./rounds";

// Builds a reading plan from parameters: a chapter range and a daily pace.
// Rounds are the usual 10-day blocks (configurable), and every day is expanded
// into the same segment structure the PDF parser produces, so rounds, posters
// and validation all work identically.

export function findChapterIndex(bookIndex, chapter) {
  return CANON_CHAPTERS.findIndex(c => c.bookIndex === bookIndex && c.chapter === chapter);
}

function findLastChapterIndex(bookIndex, chapter) {
  for (let i = CANON_CHAPTERS.length - 1; i >= 0; i--) {
    if (CANON_CHAPTERS[i].bookIndex === bookIndex && CANON_CHAPTERS[i].chapter === chapter) return i;
  }
  return -1;
}

export function countRangeChapters(startBookIndex, startChapter, endBookIndex, endChapter) {
  const start = findChapterIndex(startBookIndex, startChapter);
  const end = findLastChapterIndex(endBookIndex, endChapter);
  if (start < 0 || end < 0 || end < start) return 0;
  return end - start + 1;
}

export function generatePlan({
  startBookIndex = 0,
  startChapter = 1,
  endBookIndex = 65,
  endChapter = 22,
  chaptersPerDay = 4,
  roundSize = 10,
  name,
} = {}) {
  const perDay = Math.max(1, Math.min(20, Math.round(Number(chaptersPerDay) || 4)));
  const startIdx = findChapterIndex(Number(startBookIndex), Number(startChapter));
  const endIdx = findLastChapterIndex(Number(endBookIndex), Number(endChapter));

  if (startIdx < 0) throw new Error("That starting reference doesn't exist.");
  if (endIdx < 0) throw new Error("That ending reference doesn't exist.");
  if (endIdx < startIdx) throw new Error("The ending reference comes before the starting reference.");

  const slice = CANON_CHAPTERS.slice(startIdx, endIdx + 1);
  const days = [];

  for (let i = 0; i < slice.length; i += perDay) {
    const chunk = slice.slice(i, i + perDay);
    const segments = [];
    for (const chapter of chunk) {
      const last = segments[segments.length - 1];
      if (last && last.book === chapter.book) last.end = chapter.chapter;
      else segments.push({ book: chapter.book, start: chapter.chapter, end: chapter.chapter });
    }
    days.push({
      day: days.length + 1,
      reading: formatReading(segments),
      segments,
      chapters: chunk.length,
      parseErrors: [],
    });
  }

  const rounds = buildRounds(days, [], Math.max(1, Number(roundSize) || 10));
  const scopeLabel =
    name ||
    `${BOOKS[startBookIndex].name} ${startChapter} \u2192 ${BOOKS[endBookIndex].name} ${endChapter}`;

  return {
    name: scopeLabel,
    sourceName: "Generated schedule",
    days,
    rounds,
    roundsTable: [],
    meta: { claimedDays: days.length, claimedChapters: slice.length },
    warnings: [],
  };
}
