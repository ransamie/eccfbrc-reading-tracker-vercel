import { extractText, getDocumentProxy } from "unpdf";
import { readFile } from "node:fs/promises";
import { parseScheduleText } from "../src/lib/schedule/parser.js";
import { validatePlan } from "../src/lib/schedule/validate.js";
import { buildRounds } from "../src/lib/schedule/rounds.js";

const files = [
  "E:\\Users\\Ransom\\Documents\\RANSAMIE DIGITAL CREATIONS\\RESOURCES\\eccfbrc\\Bible_4Chapters_A_Day_Plan.pdf",
  "E:\\Users\\Ransom\\Documents\\RANSAMIE DIGITAL CREATIONS\\RESOURCES\\eccfbrc\\New_Testament_3chapters_plan_FINAL.pdf",
];

for (const file of files) {
  const buf = await readFile(file);
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  const plan = parseScheduleText(text);
  plan.rounds = buildRounds(plan.days, plan.roundsTable);
  const validation = validatePlan(plan);

  console.log("\n===", file.split("\\").at(-1));
  console.log("days:", plan.days.length, "first:", plan.days[0]?.reading, "last:", plan.days.at(-1)?.reading);
  console.log("rounds table:", plan.roundsTable.length, "rounds built:", plan.rounds.length, "last round days:", plan.rounds.at(-1)?.days.length);
  console.log("meta:", plan.meta);
  console.log("validation ok:", validation.ok, "stats:", validation.stats);
  console.log("errors:", validation.errors);
  console.log("warnings:", validation.warnings.slice(0, 10));
  console.log("day 13:", plan.days.find(d => d.day === 13)?.reading);
  console.log("day 233:", plan.days.find(d => d.day === 233)?.reading);
  console.log("day 298:", plan.days.find(d => d.day === 298)?.reading);
  console.log("multi-segment days:", plan.days.filter(d => d.segments.length > 1).length);
  console.log("max segments:", Math.max(...plan.days.map(d => d.segments.length)));
}
