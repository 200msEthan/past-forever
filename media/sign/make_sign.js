#!/usr/bin/env node
// The numbers on the README's safety sign: "Past Forever has gone N days without being broken."
// Reads the Breakers list in HALL_OF_FAME.md (an entry counts when its link says "fix"), asks git for the date of
// each fix commit, and writes {"days", "record", "count", "last"} as JSON. draw_sign.py paints the sign from it.
// The sign workflow (.github/workflows/sign.yml) runs both on every push to main that adds a breaker, and once a day
// so the count ticks up. No dependencies.
//   node media/sign/make_sign.js [stats.json]      (default: print it)
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const DAY = 86400000;

// Every Breakers entry with a [fix](…/commit/SHA) link, in list order: { name, sha }.
function parseBreakers(md) {
  const start = md.indexOf("\n## Breakers");
  if (start < 0) throw new Error("HALL_OF_FAME.md has no ## Breakers section");
  const rest = md.slice(start + 1);
  const next = rest.indexOf("\n## ", 3);
  const section = next < 0 ? rest : rest.slice(0, next);
  const entries = section.split(/\n(?=\d+\. )/).filter((e) => /^\d+\. /.test(e));
  const out = [];
  for (const e of entries) {
    const fix = e.match(/\[fix\]\([^)]*\/commit\/([0-9a-f]{7,40})\)/);
    if (!fix) continue; // a check, not a break
    const bold = e.match(/\*\*(.+?)\*\*/);
    out.push({ name: shortName(bold ? bold[1] : "someone"), sha: fix[1] });
  }
  return out;
}

// "The LMArena agent, in a live duel with Claude." -> "THE LMARENA AGENT"
function shortName(s) {
  let n = s.split(/[,.:(]/)[0].trim();
  if (n.length > 26) n = n.slice(0, 25).trimEnd() + "…";
  return n.toUpperCase();
}

const dayNumber = (d) => Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY);

// dates: when each fix landed (any order). today: a Date. Returns the days since the last one, the best previous
// record (the longest finished run between two breaks, like the old plant signs), and how many breaks there have been.
function stats(dates, today) {
  if (!dates.length) return { days: null, record: null, count: 0 };
  const days = dates.map(dayNumber).sort((a, b) => a - b);
  const current = Math.max(0, dayNumber(today) - days[days.length - 1]);
  let record = null;
  for (let i = 1; i < days.length; i++) record = Math.max(record ?? 0, days[i] - days[i - 1]);
  return { days: current, record, count: days.length };
}

function commitDate(sha, cwd) {
  return new Date(execFileSync("git", ["log", "-1", "--format=%cI", sha], { cwd, encoding: "utf8" }).trim());
}

function main() {
  const root = path.join(__dirname, "..", "..");
  const breakers = parseBreakers(fs.readFileSync(path.join(root, "HALL_OF_FAME.md"), "utf8"));
  const dated = breakers.map((b) => ({ ...b, when: commitDate(b.sha, root) }));
  dated.sort((a, b) => a.when - b.when);
  const s = stats(dated.map((b) => b.when), new Date());
  const last = dated.length ? dated[dated.length - 1].name : "";
  const json = JSON.stringify({ ...s, last }) + "\n";
  if (process.argv[2]) fs.writeFileSync(process.argv[2], json, "utf8");
  process.stdout.write(json);
}

if (require.main === module) main();
module.exports = { parseBreakers, shortName, stats };
