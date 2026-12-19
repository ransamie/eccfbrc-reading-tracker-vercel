import { buildRounds } from "./rounds";

// The canonical, storage-friendly shape of a plan. Rounds are derived from
// days on load, so we never store the same data twice.
export function compactPlan(plan) {
  return {
    name: plan.name,
    sourceName: plan.sourceName,
    days: (plan.days || []).map(d => ({
      day: d.day,
      reading: d.reading,
      segments: d.segments,
      chapters: d.chapters,
      ...(d.parseErrors?.length ? { parseErrors: d.parseErrors } : {}),
    })),
    roundsTable: plan.roundsTable || [],
    meta: plan.meta || {},
    warnings: plan.warnings || [],
  };
}

export function hydratePlan(stored) {
  const plan = {
    name: stored?.name || "Untitled plan",
    sourceName: stored?.sourceName || "",
    days: stored?.days || [],
    roundsTable: stored?.roundsTable || [],
    meta: stored?.meta || {},
    warnings: stored?.warnings || [],
  };
  return { ...plan, rounds: buildRounds(plan.days, plan.roundsTable) };
}
