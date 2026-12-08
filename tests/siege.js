// Checks for the Siege (siege/): the Python second opinion, the verdicts, the issue parser, the board and the house.
// Needs python3. No network, no git.
"use strict";
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { programFromIssue, verdict, engineClaim, judge, sameDigits } = require("../siege/attack.js");
const { summarize, board, card } = require("../siege/board.js");
const { generator, houseIssue, main: houseMain } = require("../siege/house.js");

let n = 0;
const check = (name, fn) => { fn(); n++; console.log("ok  " + name); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "siege-test-"));
const py = (src, env) => {
  const f = path.join(tmp, "p.txt");
  fs.writeFileSync(f, src);
  return JSON.parse(execFileSync("python3", ["-I", path.join(__dirname, "..", "siege", "check.py"), f], { env: { ...process.env, ...env } }).toString());
};

check("the checker gets the own square's digits by itself", () => {
  const r = py("x = 5\nforever: x = x × x\nshow x\n");
  assert.strictEqual(r.says, "settles");
  assert.strictEqual(r.digits, "918212890625");
  assert.strictEqual(r.proof, false); // settling is only a check
});

check("the checker settles a tower and a fraction", () => {
  assert.strictEqual(py("x = 7\nforever: x = 7 ^ x\nshow x\n").digits, "511565172343");
  const f = py("x = 1 / 13\nshow x\n");
  assert.strictEqual(f.digits, "923076923077");
  assert.strictEqual(f.exact, "1/13");
});

check("the checker proves never settles with a ring in the last digit", () => {
  const r = py("x = 0\nforever: x = x × x + 182\nshow x\n");
  assert.strictEqual(r.says, "never");
  assert.strictEqual(r.proof, true);
  assert.match(r.detail, /last digit goes round every 2 steps/);
});

check("a power with the name in it needs 2 digits for the ring lemma, never 1", () => {
  // x ^ x's last digit needs x's remainder by 4, which the last digit alone doesn't give: one digit isn't a proof
  const r = py("x = 2\nforever: x = x ^ x + 1\nshow x\n");
  assert.strictEqual(r.says, "never");
  assert.match(r.detail, /last 2 digits go round every 4 steps/);
});

check("a fixed small power is just a polynomial, so even bases still give a proof", () => {
  const r = py("x = 9\nforever: x = x ^ 3 + 65\nshow 30 digits of x\n");
  assert.strictEqual(r.says, "never");
  assert.strictEqual(r.proof, true);
});

check("anything outside its small language is unsupported, never guessed", () => {
  assert.strictEqual(py("x = 3\ny = 2\nshow x\n").says, "unsupported");
  assert.strictEqual(py("x = 1\nforever: x = 1 / (x + 3)\nshow x\n").says, "unsupported");
  assert.strictEqual(py("x = 1 / 2\nshow x\n").says, "unsupported");
  assert.strictEqual(py("hunt c from 1 to 9\nshow c\n").says, "unsupported");
});

check("an unchecked reply keeps the checker's reason (which can quote the program) inside the code block", () => {
  const v = verdict({ kind: "settles", text: "…1", digits: "1" }, { says: "unsupported", detail: "the checker doesn't read the line '[x](https://evil)'" });
  assert.ok(!v.why.includes("evil"));
});

check("dividing by 2 or 5 is never used for a ring proof", () => {
  // exactly: -10, -8, 0, 0, ... it settles on 0, though its last digits go 0, 2, 0 on the way
  const r = py("x = 0 − 10\nforever: x = (0 − 2 × x × x − 16 × x) / 5\nshow x\n");
  assert.notStrictEqual(r.says, "never");
  assert.strictEqual(r.digits, "000000000000");
});

check("a power's top it can't size is unsupported, not guessed big", () => {
  // 10 ^ 401 − 10 ^ 401 is 0, so this is 1; both tops are too big to keep, and a difference of two big numbers
  // could be anything
  assert.strictEqual(py("x = 10 ^ (10 ^ 401 − 10 ^ 401)\nshow x\n").says, "unsupported");
});

check("a show before the forever rule is unsupported (it shows the start, not the loop)", () => {
  assert.strictEqual(py("x = 1\nshow x\nforever: x = x + 1\n").says, "unsupported");
});

check("settles needs 1000 still steps even when the time limit cuts the run short", () => {
  const r = py("x = 5\nforever: x = x × x\nshow x\n", { SIEGE_TIME_LIMIT: "0" });
  assert.strictEqual(r.says, "unknown");
});

check("the issue form's code block is the program", () => {
  assert.strictEqual(programFromIssue("### Your loop\n\n```text\nx = 2\nforever: x = 7 ^ x + 1\nshow x\n```\n"), "x = 2\nforever: x = 7 ^ x + 1\nshow x");
  assert.strictEqual(programFromIssue("x = 5\r\nshow x"), "x = 5\nshow x");
});

check("verdicts: agreement holds, disagreement goes to a person", () => {
  const S = (d) => ({ kind: "settles", text: "…" + d, digits: d });
  assert.strictEqual(verdict(S("918212890625"), { says: "settles", digits: "918212890625", detail: "" }).v, "held");
  assert.strictEqual(verdict(S("918212890625"), { says: "settles", digits: "918212890626", detail: "" }).v, "look");
  assert.strictEqual(verdict(S("918212890625"), { says: "never", proof: true, detail: "ring" }).v, "look");
  assert.strictEqual(verdict({ kind: "never", text: "never settles" }, { says: "never", detail: "" }).v, "held");
  assert.strictEqual(verdict({ kind: "never", text: "never settles" }, { says: "settles", digits: "1", detail: "" }).v, "look");
  assert.strictEqual(verdict({ kind: "cantsee", text: "can't see the end" }, { says: "never", proof: true, detail: "" }).v, "see");
  assert.strictEqual(verdict({ kind: "cantsee", text: "can't see the end" }, { says: "settles", digits: "1", detail: "" }).v, "held");
  assert.strictEqual(verdict({ kind: "noclaim", text: "stopped" }, { says: "never", detail: "" }).v, "noclaim");
  assert.strictEqual(verdict(S("1"), { says: "unsupported", detail: "x" }).v, "unchecked");
});

check("an exact answer like 0 or -7 is compared on its last digits", () => {
  assert.ok(sameDigits(engineClaim({ lines: [{ text: "-7" }], error: null }), { digits: "999999999993" }));
  assert.ok(!sameDigits(engineClaim({ lines: [{ text: "0" }], error: null }), { digits: "000000000001" }));
});

check("a real attack runs end to end through both checkers", () => {
  const j = judge("x = 5\nforever: x = x × x\nshow x");
  assert.strictEqual(j.claim.digits, "918212890625");
  assert.strictEqual(j.v, "held");
});

check("the board escapes what attackers type", () => {
  const rec = { n: 1, at: "2026-12-08T00:00:00Z", who: "a", src: "x = 1\nforever: x = <script> & \"", engine: "stopped: </svg>", verdict: "noclaim" };
  const s = summarize([rec], { days: 3, count: 8 });
  const svg = board(s, [rec], true) + board(s, [rec], false);
  assert.ok(!svg.includes("<script>") && !svg.includes("</svg>stopped") && svg.includes("&lt;script&gt;"));
  assert.ok(card(s.top[0], 1).includes("@a"));
});

check("the house is replayable and gives the same loops for the same seed", () => {
  const a = generator(20261208), b = generator(20261208);
  for (let i = 0; i < 20; i++) assert.strictEqual(a(), b());
});

check("the house doesn't throw the same open gap at it twice", () => {
  const dir = path.join(tmp, "house");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "attacks.jsonl"), JSON.stringify({ n: 1, at: "2026-12-01T00:00:00Z", who: "the-house", src: "x = 2\nforever: x = x ^ x + 1\nshow x", verdict: "see" }) + "\n");
  execFileSync(process.execPath, [path.join(__dirname, "..", "siege", "house.js"), dir, "30", "4"]);
  const recs = fs.readFileSync(path.join(dir, "attacks.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).slice(1);
  assert.ok(!recs.some((r) => /^x = N\nforever: x = x \^ x \+ N\nshow x$/.test(r.src.replace(/\d+/g, "N"))));
});

check("re-running an issue already on the ledger keeps its first verdict", () => {
  const dir = path.join(tmp, "rerun");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "attacks.jsonl"), JSON.stringify({ n: 1, at: new Date().toISOString(), who: "a", issue: 7, src: "x = 1", verdict: "look" }) + "\n");
  fs.writeFileSync(path.join(tmp, "body7.md"), "```\nx = 5\nshow x\n```");
  execFileSync(process.execPath, [path.join(__dirname, "..", "siege", "attack.js"), "--issue", path.join(tmp, "body7.md"), "--who", "a", "--number", "7", "--data", dir]);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "out", "result.json"), "utf8")).verdict, "look");
  assert.strictEqual(fs.readFileSync(path.join(dir, "attacks.jsonl"), "utf8").trim().split("\n").length, 1);
});

check("ten attacks a day each, then a polite no", () => {
  const dir = path.join(tmp, "data");
  fs.mkdirSync(dir, { recursive: true });
  const now = new Date().toISOString();
  fs.writeFileSync(path.join(dir, "attacks.jsonl"), Array.from({ length: 10 }, (_, i) => JSON.stringify({ n: i + 1, at: now, who: "eager", src: "x = 1", verdict: "held" })).join("\n") + "\n");
  fs.writeFileSync(path.join(tmp, "body.md"), "```\nx = 5\nshow x\n```");
  execFileSync(process.execPath, [path.join(__dirname, "..", "siege", "attack.js"), "--issue", path.join(tmp, "body.md"), "--who", "eager", "--data", dir]);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "out", "result.json"), "utf8")).verdict, "limit");
  assert.strictEqual(fs.readFileSync(path.join(dir, "attacks.jsonl"), "utf8").trim().split("\n").length, 10);
});

check("no reply, house issue or card writes a bare #number (GitHub links it to some old issue)", () => {
  const bare = (t) => t.replace(/\(https?:[^)]*\)/g, "").match(/(^|[^\w&/])#\d+/m);
  const dir = path.join(tmp, "links");
  fs.mkdirSync(dir, { recursive: true });
  const see = { kind: "cantsee", text: "can't see the end" };
  const j = { why: verdict(see, { says: "never", proof: true, detail: "ring" }).why, py: { says: "never", detail: "ring" } };
  const house = houseIssue([{ rec: { n: 8, src: "x = 2", engine: see.text }, j }], 1);
  assert.ok(/Attack \d+/.test(house) && !bare(house), house);
  fs.writeFileSync(path.join(tmp, "body9.md"), "```\nx = 5\nforever: x = x × x\nshow x\n```");
  const run = () => {
    execFileSync(process.execPath, [path.join(__dirname, "..", "siege", "attack.js"), "--issue", path.join(tmp, "body9.md"), "--who", "b", "--number", "9", "--data", dir]);
    return fs.readFileSync(path.join(dir, "out", "comment.md"), "utf8");
  };
  const first = run(), again = run();
  assert.ok(!bare(first), first);
  assert.ok(!bare(again), again);
});

check("a night with a disagreement writes the house issue for it", () => {
  const dir = path.join(tmp, "housemain");
  fs.mkdirSync(dir, { recursive: true });
  const see = { kind: "cantsee", text: "can't see the end" };
  const py = { says: "never", proof: true, detail: "ring" };
  const log = console.log;
  console.log = () => {};
  try { houseMain([dir, "3", "5"], () => ({ claim: see, py, ...verdict(see, py) })); } finally { console.log = log; }
  const issue = fs.readFileSync(path.join(dir, "out", "house_issue.md"), "utf8");
  assert.match(issue, /^Attack 1: /m);
  assert.ok(!/#\d/.test(issue.replace(/\(https?:[^)]*\)/g, "")));
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${n} siege checks passed, 0 failures`);
