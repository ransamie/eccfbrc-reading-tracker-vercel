// Canonical Bible book metadata used by the Schedule Studio.
// Order is the Protestant canon (66 books). Chapter counts are the standard
// versification used by the reading plans the club publishes.

export const BOOKS = [
  { name: "Genesis", chapters: 50, testament: "OT", aliases: ["gen", "ge", "gn"] },
  { name: "Exodus", chapters: 40, testament: "OT", aliases: ["exod", "ex", "exo"] },
  { name: "Leviticus", chapters: 27, testament: "OT", aliases: ["lev", "lv"] },
  { name: "Numbers", chapters: 36, testament: "OT", aliases: ["num", "nu", "nm"] },
  { name: "Deuteronomy", chapters: 34, testament: "OT", aliases: ["deut", "dt", "deu"] },
  { name: "Joshua", chapters: 24, testament: "OT", aliases: ["josh", "jos"] },
  { name: "Judges", chapters: 21, testament: "OT", aliases: ["judg", "jdg"] },
  { name: "Ruth", chapters: 4, testament: "OT", aliases: ["ru", "rth"] },
  { name: "1 Samuel", chapters: 31, testament: "OT", aliases: ["1 sam", "1sam", "1 sa", "1sm", "first samuel"] },
  { name: "2 Samuel", chapters: 24, testament: "OT", aliases: ["2 sam", "2sam", "2 sa", "2sm", "second samuel"] },
  { name: "1 Kings", chapters: 22, testament: "OT", aliases: ["1 kgs", "1kgs", "1 ki", "first kings"] },
  { name: "2 Kings", chapters: 25, testament: "OT", aliases: ["2 kgs", "2kgs", "2 ki", "second kings"] },
  { name: "1 Chronicles", chapters: 29, testament: "OT", aliases: ["1 chr", "1chr", "1 ch", "first chronicles"] },
  { name: "2 Chronicles", chapters: 36, testament: "OT", aliases: ["2 chr", "2chr", "2 ch", "second chronicles"] },
  { name: "Ezra", chapters: 10, testament: "OT", aliases: ["ezr"] },
  { name: "Nehemiah", chapters: 13, testament: "OT", aliases: ["neh", "ne"] },
  { name: "Esther", chapters: 10, testament: "OT", aliases: ["esth", "est"] },
  { name: "Job", chapters: 42, testament: "OT", aliases: ["jb"] },
  { name: "Psalms", chapters: 150, testament: "OT", aliases: ["psalm", "psa", "ps", "pslm", "pss"] },
  { name: "Proverbs", chapters: 31, testament: "OT", aliases: ["prov", "prv", "pro"] },
  { name: "Ecclesiastes", chapters: 12, testament: "OT", aliases: ["eccl", "ecc", "eccles", "qoheleth"] },
  { name: "Song of Solomon", chapters: 8, testament: "OT", aliases: ["song of songs", "song", "sos", "canticles", "cant"] },
  { name: "Isaiah", chapters: 66, testament: "OT", aliases: ["isa", "is"] },
  { name: "Jeremiah", chapters: 52, testament: "OT", aliases: ["jer", "je"] },
  { name: "Lamentations", chapters: 5, testament: "OT", aliases: ["lam", "la"] },
  { name: "Ezekiel", chapters: 48, testament: "OT", aliases: ["ezek", "eze", "ezk"] },
  { name: "Daniel", chapters: 12, testament: "OT", aliases: ["dan", "da", "dn"] },
  { name: "Hosea", chapters: 14, testament: "OT", aliases: ["hos", "ho"] },
  { name: "Joel", chapters: 3, testament: "OT", aliases: ["jol", "jl"] },
  { name: "Amos", chapters: 9, testament: "OT", aliases: ["am"] },
  { name: "Obadiah", chapters: 1, testament: "OT", aliases: ["obad", "oba", "ob"] },
  { name: "Jonah", chapters: 4, testament: "OT", aliases: ["jon", "jnh"] },
  { name: "Micah", chapters: 7, testament: "OT", aliases: ["mic", "mi"] },
  { name: "Nahum", chapters: 3, testament: "OT", aliases: ["nah", "na"] },
  { name: "Habakkuk", chapters: 3, testament: "OT", aliases: ["hab", "hb"] },
  { name: "Zephaniah", chapters: 3, testament: "OT", aliases: ["zeph", "zep", "zp"] },
  { name: "Haggai", chapters: 2, testament: "OT", aliases: ["hag", "hg"] },
  { name: "Zechariah", chapters: 14, testament: "OT", aliases: ["zech", "zec", "zc"] },
  { name: "Malachi", chapters: 4, testament: "OT", aliases: ["mal", "ml"] },
  { name: "Matthew", chapters: 28, testament: "NT", aliases: ["matt", "mt", "mat"] },
  { name: "Mark", chapters: 16, testament: "NT", aliases: ["mk", "mrk", "mar"] },
  { name: "Luke", chapters: 24, testament: "NT", aliases: ["lk", "luk", "lu"] },
  { name: "John", chapters: 21, testament: "NT", aliases: ["jn", "joh"] },
  { name: "Acts", chapters: 28, testament: "NT", aliases: ["ac", "act"] },
  { name: "Romans", chapters: 16, testament: "NT", aliases: ["rom", "ro", "rm"] },
  { name: "1 Corinthians", chapters: 16, testament: "NT", aliases: ["1 cor", "1cor", "1 co", "first corinthians"] },
  { name: "2 Corinthians", chapters: 13, testament: "NT", aliases: ["2 cor", "2cor", "2 co", "second corinthians"] },
  { name: "Galatians", chapters: 6, testament: "NT", aliases: ["gal", "ga"] },
  { name: "Ephesians", chapters: 6, testament: "NT", aliases: ["eph", "ep"] },
  { name: "Philippians", chapters: 4, testament: "NT", aliases: ["phil", "php"] },
  { name: "Colossians", chapters: 4, testament: "NT", aliases: ["col", "co"] },
  { name: "1 Thessalonians", chapters: 5, testament: "NT", aliases: ["1 thess", "1thess", "1 th", "first thessalonians"] },
  { name: "2 Thessalonians", chapters: 3, testament: "NT", aliases: ["2 thess", "2thess", "2 th", "second thessalonians"] },
  { name: "1 Timothy", chapters: 6, testament: "NT", aliases: ["1 tim", "1tim", "1 ti", "first timothy"] },
  { name: "2 Timothy", chapters: 4, testament: "NT", aliases: ["2 tim", "2tim", "2 ti", "second timothy"] },
  { name: "Titus", chapters: 3, testament: "NT", aliases: ["tit", "ti"] },
  { name: "Philemon", chapters: 1, testament: "NT", aliases: ["phlm", "phm", "philem"] },
  { name: "Hebrews", chapters: 13, testament: "NT", aliases: ["heb", "hbr"] },
  { name: "James", chapters: 5, testament: "NT", aliases: ["jas", "jm", "ja"] },
  { name: "1 Peter", chapters: 5, testament: "NT", aliases: ["1 pet", "1pet", "1 pe", "first peter"] },
  { name: "2 Peter", chapters: 3, testament: "NT", aliases: ["2 pet", "2pet", "2 pe", "second peter"] },
  { name: "1 John", chapters: 5, testament: "NT", aliases: ["1 jn", "1jn", "1 jo", "first john"] },
  { name: "2 John", chapters: 1, testament: "NT", aliases: ["2 jn", "2jn", "2 jo", "second john"] },
  { name: "3 John", chapters: 1, testament: "NT", aliases: ["3 jn", "3jn", "3 jo", "third john"] },
  { name: "Jude", chapters: 1, testament: "NT", aliases: ["jud", "jd"] },
  { name: "Revelation", chapters: 22, testament: "NT", aliases: ["rev", "re", "rv", "revelations", "apocalypse"] },
];

export const BOOK_BY_NAME = new Map(BOOKS.map((b, i) => [b.name, { ...b, index: i }]));
export const TOTAL_CHAPTERS = BOOKS.reduce((sum, b) => sum + b.chapters, 0);
export const OT_CHAPTERS = BOOKS.filter(b => b.testament === "OT").reduce((s, b) => s + b.chapters, 0);
export const NT_CHAPTERS = TOTAL_CHAPTERS - OT_CHAPTERS;

// Flat canonical list: every chapter in order.
export const CANON_CHAPTERS = BOOKS.flatMap((book, bookIndex) =>
  Array.from({ length: book.chapters }, (_, i) => ({ book: book.name, bookIndex, chapter: i + 1 }))
);

export function chapterKey(bookIndex, chapter) {
  return bookIndex * 1000 + chapter;
}

// Normalize the book part of a reading: roman numerals, ordinals, spacing,
// periods, and the common "Psalm"/"Song of Songs" variants.
export function normalizeBookText(text) {
  let s = String(text || "").trim();
  s = s.replace(/\./g, " ");
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/^(first|1st)\s+/i, "1 ");
  s = s.replace(/^(second|2nd)\s+/i, "2 ");
  s = s.replace(/^(third|3rd)\s+/i, "3 ");
  s = s.replace(/^iii\b/i, "3");
  s = s.replace(/^ii\b/i, "2");
  s = s.replace(/^i\b/i, "1");
  s = s.replace(/^([1-3])\s*(?=[a-z])/i, "$1 ");
  s = s.replace(/\bpsalm\b/i, "Psalms");
  s = s.replace(/\bpsalms\s+of\s+solomon\b/i, "Song of Solomon");
  s = s.replace(/\bsong\s+of\s+songs\b/i, "Song of Solomon");
  s = s.replace(/\bcanticles\b/i, "Song of Solomon");
  return s.replace(/\s+/g, " ").trim();
}

// Aliases sorted longest-first so "1 Samuel" wins over "1".
export const BOOK_ALIASES = (() => {
  const entries = [];
  for (const book of BOOKS) {
    entries.push({ alias: book.name.toLowerCase(), book });
    for (const a of book.aliases) entries.push({ alias: a.toLowerCase(), book });
  }
  return entries.sort((a, b) => b.alias.length - a.alias.length);
})();

export function matchBookAtStart(text) {
  const normalized = normalizeBookText(text).toLowerCase();
  for (const { alias, book } of BOOK_ALIASES) {
    if (normalized === alias || normalized.startsWith(alias + " ")) {
      return { book, rest: normalized.slice(alias.length).trim() };
    }
  }
  return null;
}

export function formatBookReference(bookName, start, end, { spaced = false } = {}) {
  const dash = spaced ? " \u2013 " : "\u2013";
  if (!end || end === start) return `${bookName} ${start}`;
  return `${bookName} ${start}${dash}${end}`;
}
