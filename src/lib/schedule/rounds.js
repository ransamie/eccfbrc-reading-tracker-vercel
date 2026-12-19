// Groups days into rounds (10-day blocks by default), honouring an explicit
// Round/Days table from the source PDF when one is present.

export const DEFAULT_ROUND_SIZE = 10;

export function buildRounds(days, roundsTable = [], roundSize = DEFAULT_ROUND_SIZE) {
  if (!days?.length) return [];

  const byDay = new Map(days.map(d => [d.day, d]));
  const maxDay = days.at(-1).day;
  const rounds = [];

  if (roundsTable?.length) {
    for (const r of roundsTable) {
      const end = Math.min(r.endDay, maxDay);
      const roundDays = [];
      for (let d = r.startDay; d <= end; d++) if (byDay.has(d)) roundDays.push(byDay.get(d));
      if (!roundDays.length) continue;
      rounds.push(makeRound(r.number, roundDays));
    }
    const covered = new Set(rounds.flatMap(r => r.days.map(d => d.day)));
    const leftovers = days.filter(d => !covered.has(d.day));
    if (leftovers.length) {
      const nextNumber = (rounds.at(-1)?.number || 0) + 1;
      rounds.push(makeRound(nextNumber, leftovers));
    }
    return rounds;
  }

  for (let start = 1; start <= maxDay; start += roundSize) {
    const end = Math.min(start + roundSize - 1, maxDay);
    const roundDays = [];
    for (let d = start; d <= end; d++) if (byDay.has(d)) roundDays.push(byDay.get(d));
    if (roundDays.length) rounds.push(makeRound(rounds.length + 1, roundDays));
  }
  return rounds;
}

function makeRound(number, roundDays) {
  return {
    number,
    startDay: roundDays[0].day,
    endDay: roundDays.at(-1).day,
    days: roundDays,
    chapters: roundDays.reduce((sum, d) => sum + d.chapters, 0),
  };
}

export function roundForDay(rounds, day) {
  return rounds.find(r => day >= r.startDay && day <= r.endDay) || null;
}

export function formatRoundTitle(pattern, roundNumber) {
  return String(pattern || "BIBLE READING ROUND {n}").replace(/\{n\}/g, String(roundNumber));
}

export function summarizeRound(round) {
  if (!round?.days?.length) return "";
  const first = round.days[0];
  const last = round.days.at(-1);
  return `${first.reading} \u2026 ${last.reading}`;
}
