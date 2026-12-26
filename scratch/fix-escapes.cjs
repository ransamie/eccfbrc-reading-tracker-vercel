const fs = require("fs");

const files = [
  "src/app/components/schedule/ScheduleStudio.js",
  "src/app/components/schedule/RoundPoster.js",
];

const map = {
  "\\u2013": "\u2013",
  "\\u2014": "\u2014",
  "\\u2026": "\u2026",
  "\\u00b7": "\u00b7",
  "\\u2192": "\u2192",
  "\\u00d7": "\u00d7",
  "\\u201c": "\u201c",
  "\\u201d": "\u201d",
};

for (const file of files) {
  let text = fs.readFileSync(file, "utf8");
  for (const [escaped, char] of Object.entries(map)) text = text.split(escaped).join(char);
  fs.writeFileSync(file, text);
  console.log("normalized", file);
}
