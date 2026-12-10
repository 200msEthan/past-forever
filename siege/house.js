// The house: attacks Past Forever every night with random loops, through the same two checkers as everyone else.
//
//   node siege/house.js DATA_DIR COUNT SEED [OPEN_ISSUES_JSON]
//
// OPEN_ISSUES_JSON is the open Siege issues ([{number, body}]): a kind of loop one of them already shows (the census
// opens some too) isn't asked about again.
// Appends one line per loop to DATA_DIR/attacks.jsonl as "the-house". If any loop needs a look, it writes
// DATA_DIR/out/house_issue.md so the workflow can open one issue for a person to check. No AI: the loops come from a
// seeded random generator, so any night can be replayed.
// It also judges again every loop in the house's own open issues: once Past Forever and the second checker agree on all
// of them, it writes DATA_DIR/out/settled.json so the workflow can close that issue with the new answer (a fixed gap
// shouldn't sit open looking like work nobody did).
"use strict";
const fs = require("fs");
const path = require("path");
const { judge, readAttacks } = require("./attack.js");

function generator(seed) {
  let s = seed >>> 0;
  const rnd = (k) => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) % k; };
  const pick = (a) => a[rnd(a.length)];
  const c = () => rnd(400) + 1;
  const forms = [
    () => `x = ${rnd(10)}\nforever: x = x × x + ${c()}`,
    () => `x = ${rnd(10)}\nforever: x = x ^ ${pick([3, 4, 5, 7])} + ${c()}`,
    () => `x = ${rnd(5)}\nforever: x = ${pick([2, 3, 7, 9, 11, 13])} ^ x + ${rnd(50)}`,
    () => `x = ${rnd(9) + 2}\nforever: x = x ^ x + ${rnd(30)}`,
    () => `x = ${rnd(10)}\nforever: x = (${c()} + ${rnd(20)} × x + ${rnd(9) + 1} × x × x) / ${pick([1, 3, 7, 9, 11, 13])}`,
    () => `x = ${rnd(10)}\nforever: x = ${pick([10, 100])} × x + ${c()}`,
  ];
  return () => pick(forms)() + `\nshow ${pick([12, 12, 30])} digits of x\n`.replace("show 12 digits of x", "show x");
}

function houseIssue(looks, seed) {
  const body = ["The house's nightly attack found new kinds of loop where the two checkers disagree. A person should look at each (later loops of the same shape are only logged on the board).", ""];
  for (const { rec, j } of looks) {
    body.push(`Attack ${rec.n}: ${j.why}`, "", "~~~text", rec.src, "~~~", "", "~~~text", "Past Forever:   " + rec.engine, "Python check:   " + j.py.says + "  (" + j.py.detail + ")", "~~~", "");
  }
  body.push("<sub>Automatic, from siege/house.js with seed " + seed + ". No AI decides this.</sub>");
  return body.join("\n");
}

// judgeFn is the checkers; a test passes a stand-in so it can force a disagreement
// the kinds of loop that open issues already show: every fenced program with a forever rule in it
function issueShapes(issues) {
  const out = new Set();
  for (const is of issues || []) {
    const re = /(```|~~~)[^\n]*\n([\s\S]*?)\n?\1/g;
    let b;
    while ((b = re.exec(String(is.body || "").replace(/\r/g, "")))) if (/forever:/.test(b[2])) out.add(b[2].trim().replace(/\d+/g, "N"));
  }
  return out;
}

// the programs in one issue body: each fenced block with a forever rule in it
function programs(body) {
  const out = [];
  const re = /(```|~~~)[^\n]*\n([\s\S]*?)\n?\1/g;
  let b;
  while ((b = re.exec(String(body || "").replace(/\r/g, "")))) if (/forever:/.test(b[2])) out.push(b[2].trim());
  return out;
}

const HOUSE_MARK = "siege/house.js";
const HOUSE_AUTHOR = "github-actions[bot]";

// both checkers gave the same answer: a "held" on a real claim. A rerun where a checker failed, couldn't read the loop,
// or Past Forever still can't see the end is not agreement, so it never closes anything.
const agrees = (j) => j.v === "held" && j.claim && j.claim.kind !== "cantsee";

// the house's own open issues whose every loop the two checkers now agree on: [{number, updated_at, text}]
function settled(issues, judgeFn) {
  const done = [];
  for (const is of issues || []) {
    // the house's own issues only: opened by the workflow's bot AND carrying its mark. A contributor's attack is theirs.
    if (is.user !== HOUSE_AUTHOR || !String(is.body || "").includes(HOUSE_MARK)) continue;
    const srcs = programs(is.body);
    if (!srcs.length) continue;
    const answers = [];
    let open = false;
    for (const src of srcs) {
      const j = judgeFn(src);
      if (!agrees(j)) { open = true; break; }
      answers.push({ src, engine: String(j.claim.text).slice(0, 300), why: j.why });
    }
    if (open) continue;
    const text = ["Past Forever has caught up: the two checkers now agree on every loop in this issue, so the house is closing it.", ""];
    for (const a of answers) text.push("~~~text", a.src, "~~~", "", "~~~text", "Past Forever:   " + a.engine, "~~~", "", a.why, "");
    text.push("<sub>Automatic, from siege/house.js. No AI decides this.</sub>");
    done.push({ number: is.number, updated_at: is.updated_at || "", text: text.join("\n") });
  }
  return done;
}

function main(args = process.argv.slice(2), judgeFn = judge) {
  const [dir, count, seed, issuesFile] = args;
  let issues = [];
  try { if (issuesFile) issues = JSON.parse(fs.readFileSync(issuesFile, "utf8")); } catch (_) { /* no list: ask as before */ }
  const out = path.join(dir, "out");
  fs.mkdirSync(out, { recursive: true });
  const next = generator(Number(seed));
  const before = readAttacks(dir);
  let n = before.length;
  // one issue per new kind of loop, not one a night: a shape is the program with its numbers taken out
  const shape = (src) => src.replace(/\d+/g, "N");
  const needsPerson = (v) => v === "look" || v === "see";
  const flagged = new Set(before.filter((r) => needsPerson(r.verdict)).map((r) => shape(r.src)).concat([...issueShapes(issues)]));
  const looks = [];
  for (let i = 0; i < Number(count); i++) {
    // a shape already waiting for a person is skipped, so the feed shows fresh attacks, not the same gap every night
    let src = next().trim();
    for (let t = 0; t < 20 && flagged.has(shape(src)); t++) src = next().trim();
    const j = judgeFn(src);
    const rec = { n: ++n, at: new Date().toISOString(), who: "the-house", issue: null, ai: "the house's dice", aiBy: "house", src, engine: j.claim.text.slice(0, 160), py: j.py.says, detail: String(j.py.detail).slice(0, 200), verdict: j.v };
    fs.appendFileSync(path.join(dir, "attacks.jsonl"), JSON.stringify(rec) + "\n");
    if (needsPerson(j.v) && !flagged.has(shape(src))) { flagged.add(shape(src)); looks.push({ rec, j }); }
  }
  if (looks.length) fs.writeFileSync(path.join(out, "house_issue.md"), houseIssue(looks, seed));
  const fixed = settled(issues, judgeFn);
  if (fixed.length) fs.writeFileSync(path.join(out, "settled.json"), JSON.stringify(fixed));
  console.log(`the house ran ${count} loops, ${looks.length} need a look, ${fixed.length} old find(s) now settled`);
}

module.exports = { generator, houseIssue, issueShapes, programs, settled, main };
if (require.main === module) main();
