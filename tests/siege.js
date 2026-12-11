// Checks for the Siege (siege/): the Python second opinion, the verdicts, the issue parser, the board and the house.
// Needs python3. No network, no git.
"use strict";
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { programFromIssue, aiFromIssue, handsFromIssue, HANDS, verdict, engineClaim, judge, sameDigits } = require("../siege/attack.js");
const { summarize, board, card, MIN_TEXT, SHOWN } = require("../siege/board.js");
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

check("a tower x = a ^ x + c settles, and the checker proves it (Carmichael's lambda)", () => {
  // digits checked by hand with Python's own pow, walking lambda down from 10^12 (census, 12-09)
  const r = py("x = 0\nforever: x = 2 ^ x + 3\nshow x\n");
  assert.strictEqual(r.says, "settles");
  assert.strictEqual(r.proof, true);
  assert.strictEqual(r.digits, "836425781251");
  const z = py("x = 0\nforever: x = 10 ^ x\nshow x\n");
  assert.deepStrictEqual([z.says, z.proof, z.digits], ["settles", true, "000000000000"]);
  // the same 3 written as 1 + 2 is the same tower, so it gets the same proof
  const y = py("x = 0\nforever: x = 2 ^ x + (1 + 2)\nshow x\n");
  assert.deepStrictEqual([y.says, y.proof, y.digits], ["settles", true, "836425781251"]);
  const w = py("x = 0\nforever: x = 2 ^ x + 1 + 2\nshow x\n"); // the same, read as (2 ^ x + 1) + 2
  assert.deepStrictEqual([w.says, w.proof, w.digits], ["settles", true, "836425781251"]);
  const g = py("x = 0\nforever: x = 2 ^ x + (1 / 3 + 8 / 3)\nshow x\n"); // thirds that add up to 3
  assert.deepStrictEqual([g.says, g.proof, g.digits], ["settles", true, "836425781251"]);
  // a minus can shrink x, so no tower proof: back to a plain check
  assert.strictEqual(py("x = 5\nforever: x = 2 ^ x - 3\nshow x\n").proof, false);
});

check("x = c / x + d settles when 10 divides c, and the checker proves it", () => {
  const r = py("x = 1\nforever: x = 10 / x + 1\nshow x\n");
  assert.deepStrictEqual([r.says, r.proof, r.digits], ["settles", true, "368379351911"]); // the root of x × x = x + 10 ending in 1
  // 3 doesn't have a 10 in it: no proof, only the check
  assert.strictEqual(py("x = 1\nforever: x = 3 / x + 1\nshow x\n").proof, false);
});

check("Past Forever can't see a loop the checker proves settles: a person looks", () => {
  const v = verdict({ kind: "cantsee", text: "can't see the end" }, { says: "settles", proof: true, digits: "836425781251", detail: "a tower" });
  assert.strictEqual(v.v, "see");
  assert.match(v.why, /settles on …836425781251/);
  // a settles that's only a check proves nothing against "can't see the end"
  assert.strictEqual(verdict({ kind: "cantsee", text: "" }, { says: "settles", proof: false, digits: "1", detail: "" }).v, "held");
});

check("the house doesn't ask about a kind of loop an open issue already shows", () => {
  const dir = path.join(tmp, "house-issues");
  fs.mkdirSync(dir, { recursive: true });
  const issues = path.join(tmp, "issues.json");
  fs.writeFileSync(issues, JSON.stringify([{ number: 9, body: "~~~text\nx = 0\nforever: x = 2 ^ x + 3\nshow x\n~~~" }]));
  houseMain([dir, "40", "4", issues], (src) => ({ v: /\d+ \^ x/.test(src) ? "see" : "held", claim: { text: "" }, py: { says: "", detail: "" }, why: "" }));
  const asked = fs.existsSync(path.join(dir, "out", "house_issue.md")) ? fs.readFileSync(path.join(dir, "out", "house_issue.md"), "utf8") : "";
  assert.ok(!/\d+ \^ x \+ \d+\nshow x\n/.test(asked), "the tower shape already has issue 9");
});

check("the house closes its own old find once the two checkers agree, and leaves contributors' and open ones alone", () => {
  const { settled } = require("../siege/house.js");
  const house = (n, prog, user = "github-actions[bot]") => ({ number: n, user, updated_at: "t" + n, body: "Attack 8: ...\n\n~~~text\n" + prog + "\n~~~\n\n~~~text\nPast Forever:   can't see the end\n~~~\n\n<sub>Automatic, from siege/house.js with seed 1.</sub>" });
  const issues = [
    house(128, "x = 2\nforever: x = x ^ x + 13\nshow x"),          // engine caught up
    house(129, "x = 0\nforever: x = 2 ^ x + 3\nshow x"),           // still a gap
    { number: 130, body: "### Your loop\n\n```text\nx = 2\nforever: x = x ^ x + 13\nshow x\n```" }, // a contributor's
    house(131, "x = 2\nforever: x = x ^ x + 13\nshow x", "someone"),  // a contributor who pasted the house's mark
    house(132, "x = 3\nforever: x = x ^ x + 5\nshow x"),           // a checker failed on the rerun
    house(133, "x = 4\nforever: x = x ^ x + 7\nshow x"),           // Past Forever still can't see the end
  ];
  const judgeFn = (src) => /\+ 5/.test(src) ? { v: "unchecked", claim: { kind: "never", text: "never settles" }, why: "" }
    : /\+ 7/.test(src) ? { v: "held", claim: { kind: "cantsee", text: "can't see the end" }, why: "" }
    : /x \^ x/.test(src) ? { v: "held", claim: { kind: "never", text: "never settles" }, why: "Both say never settles." }
    : { v: "see", claim: { kind: "cantsee", text: "can't see the end" }, why: "" };
  const done = settled(issues, judgeFn);
  assert.deepStrictEqual(done.map((d) => d.number), [128]);
  assert.strictEqual(done[0].updated_at, "t128");
  assert.match(done[0].text, /Past Forever:   never settles/);
  assert.ok(!/#\d/.test(done[0].text), done[0].text);
});

check("a night run writes settled.json for a fixed house find", () => {
  const dir = path.join(tmp, "house-settled");
  fs.mkdirSync(dir, { recursive: true });
  const issues = path.join(tmp, "issues-settled.json");
  fs.writeFileSync(issues, JSON.stringify([{ number: 7, user: "github-actions[bot]", body: "~~~text\nx = 2\nforever: x = x ^ x + 13\nshow x\n~~~\n<sub>Automatic, from siege/house.js with seed 1.</sub>" }]));
  const log = console.log;
  console.log = () => {};
  try { houseMain([dir, "2", "4", issues], () => ({ v: "held", claim: { kind: "never", text: "never settles" }, py: { says: "never", detail: "" }, why: "" })); } finally { console.log = log; }
  const s = JSON.parse(fs.readFileSync(path.join(dir, "out", "settled.json"), "utf8"));
  assert.deepStrictEqual(s.map((d) => d.number), [7]);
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
  assert.ok(recs.every((r) => r.ai === "the house's dice" && r.aiBy === "house")); // random loops, no AI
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

check("the form's AI box gives a short plain name, or none", () => {
  const form = (ai) => "### Your loop\n\n```text\nx = 5\nshow x\n```\n\n### Which AI wrote it?\n\n" + ai + "\n";
  assert.strictEqual(aiFromIssue(form("claude-opus-5-5")), "claude-opus-5-5");
  assert.strictEqual(aiFromIssue(form("_No response_")), null);
  assert.strictEqual(aiFromIssue(form("<img src=x onerror=alert(1)> GPT")), "img srcx onerroralert(1) GPT");
  assert.strictEqual(aiFromIssue(form("a".repeat(90))).length, 40);
  assert.strictEqual(aiFromIssue("```\nx = 5\n```"), null);
});

check("only Night Clerk's attacks count as run by the house; a typed name is the attacker's word", () => {
  const dir = path.join(tmp, "ai");
  fs.mkdirSync(dir, { recursive: true });
  const body = path.join(tmp, "bodyai.md");
  fs.writeFileSync(body, "```\nx = 5\nforever: x = x × x\nshow x\n```\n\n### Which AI wrote it?\n\ngpt-oss-20b\n");
  const run = (who, number) => execFileSync(process.execPath, [path.join(__dirname, "..", "siege", "attack.js"), "--issue", body, "--who", who, "--number", number, "--data", dir]);
  run("night-clerk-bite[bot]", "1");
  run("someone", "2");
  const recs = fs.readFileSync(path.join(dir, "attacks.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepStrictEqual(recs.map((r) => [r.ai, r.aiBy]), [["gpt-oss-20b", "house"], ["gpt-oss-20b", "attacker"]]);
  const s = summarize(recs, {});
  // the house's run and a person's typed name are separate rows, so a claim never borrows the house's check mark
  assert.deepStrictEqual(s.ais.map((a) => [a.ai, a.loops, a.house, a.named]), [["gpt-oss-20b", 1, true, 0], ["gpt-oss-20b", 1, false, 1]]);
  assert.deepStrictEqual(s.top.map((p) => p.who), ["someone"]); // the house's models aren't people on the board
  const svg = board(s, recs, true);
  assert.ok(svg.includes("WHICH AIs CAN BREAK IT") && svg.includes("run by the house") && svg.includes("named by 1 attacker"));
  // a row whose loops didn't run is "nothing flagged", never "everything held"
  const stopped = summarize([{ n: 1, who: "b", ai: "X", aiBy: "attacker", src: "show y", verdict: "noclaim" }], {});
  assert.ok(board(stopped, [], true).includes("nothing flagged") && !board(stopped, [], true).includes("everything held"));
  // Night Clerk is the house even when it leaves the AI box empty, so it never shows up as a person
  fs.writeFileSync(body, "```\nx = 5\nforever: x = x × x\nshow x\n```\n");
  run("night-clerk-bite[bot]", "3");
  const last = JSON.parse(fs.readFileSync(path.join(dir, "attacks.jsonl"), "utf8").trim().split("\n").pop());
  assert.deepStrictEqual([last.ai, last.aiBy], [null, "house"]);
  assert.strictEqual(last.who, "night-clerk-bite[bot]");
  assert.ok(!fs.readFileSync(path.join(dir, "out", "comment.md"), "utf8").includes("Your card")); // no card for the house
  // an ordinary account spelled like the cleaned bot login is a person, not the house
  assert.deepStrictEqual(summarize([{ n: 4, who: "night-clerk-bitebot", src: "show 1", verdict: "held" }], {}).top.map((p) => p.who), ["night-clerk-bitebot"]);
  // someone typing "no AI named" doesn't land in the row for attacks that named nobody
  const blank = summarize([{ n: 5, who: "a", ai: "no AI named", aiBy: "attacker", src: "show 1", verdict: "look" }, { n: 6, who: "b", verdict: "held" }], {});
  assert.strictEqual(blank.ais.length, 2);
  const typed = board(blank, [], true);
  assert.strictEqual(typed.split("nobody named an AI").length - 1, 1); // only the truly unnamed row says so
  // old house records without an AI name and new ones naming the dice are one row
  // an unnamed Night Clerk loop is AI-written; a typed-in record claiming the house's login is not the house's
  const sides = summarize([{ n: 1, who: "night-clerk-bite[bot]", aiBy: "house", src: "show 1", verdict: "look" }, { n: 2, who: "the-house", ai: "x", aiBy: "attacker", src: "show 1", verdict: "held" }], {});
  assert.deepStrictEqual([sides.vs.ai.loops, sides.vs.ai.flagged, sides.dice], [2, 1, 0]);
  const dice = summarize([{ n: 1, who: "the-house", verdict: "held" }, { n: 2, who: "the-house", ai: "the house's dice", aiBy: "house", verdict: "held" }], {});
  assert.deepStrictEqual(dice.ais.map((a) => [a.ai, a.loops]), [["the house's dice", 2]]);
});

check("AIs rank by hit rate, AI against human is counted apart from the house's dice, and every count is labeled", () => {
  const r = (n, who, ai, aiBy, verdict) => ({ n, at: "2026-12-08T01:00:00Z", who, ai, aiBy, src: "x = 1\nforever: x = x + 1\nshow x", engine: "e", verdict });
  const recs = [
    r(1, "a", "busy", "attacker", "look"), r(2, "a", "busy", "attacker", "held"), r(3, "a", "busy", "attacker", "held"), r(4, "a", "busy", "attacker", "held"),
    r(5, "b", "sharp", "attacker", "see"),
    r(6, "c", null, null, "held"), r(7, "c", null, null, "look"),
    r(8, "the-house", "the house's dice", "house", "look"), r(9, "the-house", "the house's dice", "house", "held"),
  ];
  const s = summarize(recs, { count: 8, days: 2 });
  const order = s.ais.map((a) => a.ai);
  assert.ok(order[0] === "sharp" && order.indexOf("the house's dice") < order.indexOf("busy")); // 1 of 1, then 1 of 2, then 1 of 4
  assert.deepStrictEqual(s.vs, { ai: { loops: 5, flagged: 2, rate: 0.4 }, human: { loops: 2, flagged: 1, rate: 0.5 },
    bare: { loops: 0, flagged: 0, rate: 0 }, tools: { loops: 0, flagged: 0, rate: 0 }, unsaid: { loops: 5, flagged: 2, rate: 0.4 } });
  const svg = board(s, recs, true);
  assert.ok(svg.includes("AI VS HUMAN") && svg.includes("40%  (2 of 5)") && svg.includes("50%  (1 of 2)"));
  assert.ok(svg.includes("people attacked here") && svg.includes("Hall of Fame, all time") && !svg.includes("breakers ever"));
});

check("bare hands and with tools: the form's answer is read, recorded only for AI loops, and split on the board", () => {
  const form = (a) => "### Your loop\n\n```text\nx = 5\nshow x\n```\n\n### Which AI wrote it?\n\nclaude\n\n### Did your AI run code to find it?\n\n" + a + "\n";
  assert.strictEqual(handsFromIssue(form(HANDS.bare)), "bare");
  assert.strictEqual(handsFromIssue(form(HANDS.tools)), "tools");
  assert.strictEqual(handsFromIssue(form("I wrote it myself, or not sure")), null);
  assert.strictEqual(handsFromIssue(form("_No response_")), null);
  assert.strictEqual(handsFromIssue("### Which AI wrote it?\n\nclaude\n"), null); // an old form has no such box
  // what the send path posts reads back the same way
  const { issueFor } = require("../siege/send.js");
  assert.strictEqual(handsFromIssue(issueFor("show 1", "claude", true).body), "tools");
  assert.strictEqual(handsFromIssue(issueFor("show 1", "claude", false).body), "bare");
  assert.strictEqual(handsFromIssue(issueFor("show 1", "claude", "true").body), null); // only a real boolean counts
  assert.strictEqual(handsFromIssue(issueFor("show 1", "claude").body), null);
  // the judge records it for an AI loop, and drops it when nobody named an AI
  const dir = path.join(tmp, "hands");
  fs.mkdirSync(dir, { recursive: true });
  const body = path.join(tmp, "bodyhands.md");
  const run = (who, number, text) => { fs.writeFileSync(body, text); execFileSync(process.execPath, [path.join(__dirname, "..", "siege", "attack.js"), "--issue", body, "--who", who, "--number", number, "--data", dir]); };
  run("a", "1", form(HANDS.bare));
  run("b", "2", form(HANDS.tools));
  run("c", "3", form(HANDS.tools).replace("claude", "_No response_"));
  const recs = fs.readFileSync(path.join(dir, "attacks.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepStrictEqual(recs.map((r) => r.hands), ["bare", "tools", undefined]);
  // board: four rows, each counted on its own, with the key under them
  const r = (n, who, ai, hands, verdict) => ({ n, who, ai, aiBy: ai ? "attacker" : null, ...(hands ? { hands } : {}), src: "show 1", verdict });
  const s = summarize([r(1, "a", "x", "bare", "look"), r(2, "a", "x", "bare", "held"), r(3, "b", "y", "tools", "held"), r(4, "c", "z", "sideways", "look"), r(5, "d", null, "bare", "held")], {});
  assert.deepStrictEqual([s.vs.bare, s.vs.tools, s.vs.unsaid, s.vs.human].map((v) => [v.loops, v.flagged]), [[2, 1], [1, 0], [1, 1], [1, 0]]);
  for (const wide of [true, false]) {
    const svg = board(s, [], wide);
    assert.ok(svg.includes("AI, bare hands") && svg.includes("AI, with tools") && svg.includes("AI, didn&quot;t say".replace("&quot;", "'")) && svg.includes("Bare hands:"));
  }
  assert.ok(board(s, [], true).includes("50%  (1 of 2)"));
});

check("no word on either board is under 12 px where README shows it, and none runs off the edge", () => {
  // CH 12-11: "no one should have to squint". The wide board shows at 800 px (half its 1600), the phone one at
  // about 358 px. Before this, table headers, sublabels and the footer drew at 8 to 9 px.
  const long = "x".repeat(40);
  const recs = [];
  for (let i = 1; i <= 9; i++) {
    recs.push({ n: 900 + i, who: `attacker-number-${i}-with-a-long-login`, ai: `${long}-${i}`, aiBy: "attacker", hands: i % 2 ? "bare" : "tools",
      src: "forever: x = 100000 × x × x + 123456789 + 7 ^ x", verdict: i % 3 ? "held" : "see", engine: "…" + "8".repeat(60) });
  }
  // CodeRabbit on PR 184: 100 attackers naming one AI, and one person with 100 attacks, 100 flagged
  for (let i = 0; i < 100; i++) {
    recs.push({ n: 2000 + i, who: `crowd-${i}`, ai: "Shared Model", aiBy: "attacker", hands: "bare", src: "x = 1", verdict: "held", engine: "…1" });
    recs.push({ n: 3000 + i, who: "the-same-very-long-login-x", ai: `${long}-1`, aiBy: "attacker", hands: "bare", src: "x = 1", verdict: "see", engine: "…1" });
  }
  const s = summarize(recs, { count: 12345, days: 12345 });
  for (const [wide, name] of [[true, "wide"], [false, "phone"]]) {
    const svg = board(s, recs, wide);
    const W = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
    let texts = 0;
    const boxes = [];
    for (const m of svg.matchAll(/<text x="([\d.]+)" y="[\d.]+" font-size="([\d.]+)" fill="[^"]*" ?([^>]*)>([^<]*)<\/text>/g)) {
      const [, x, size, extra, body] = m;
      const shown = Number(size) * SHOWN[name];
      assert.ok(shown >= 12, `${name}: "${body}" is ${shown.toFixed(1)} px on screen`);
      // DejaVu Sans Mono: every character is 0.602 of the font size wide
      const w = [...body.replace(/&[a-z]+;/g, "x")].length * 0.602 * Number(size);
      const left = /anchor="end"/.test(extra) ? x - w : /anchor="middle"/.test(extra) ? x - w / 2 : Number(x);
      assert.ok(left >= 20 && left + w <= W - 20, `${name}: "${body}" runs off the edge (${Math.round(left)} to ${Math.round(left + w)} of ${W})`);
      boxes.push({ y: Number(m[0].match(/ y="([\d.]+)"/)[1]), size: Number(size), left, right: left + w, body });
      texts++;
    }
    // two words on the same line never touch
    for (const a of boxes) for (const b of boxes) {
      if (a === b || a.left > b.left || Math.abs(a.y - b.y) >= Math.min(a.size, b.size) * 0.8) continue;
      assert.ok(a.right + 4 <= b.left || (a.left === b.left && a.body === b.body), `${name}: "${a.body}" runs into "${b.body}"`);
    }
    assert.ok(texts > 40, `${name}: only ${texts} words found`);
  }
  assert.deepStrictEqual(MIN_TEXT, { wide: 24, phone: 27 });
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${n} siege checks passed, 0 failures`);
