// The Siege: judge one attack. Runs a Past Forever program through the engine (cli.js) and through the separate
// Python checker (siege/check.py), compares the two, and records the result.
//
//   node siege/attack.js --issue body.md --who LOGIN --number 12 --data DIR
//   node siege/attack.js --program prog.txt --who LOGIN --data DIR          (no issue, e.g. the house)
//
// DIR holds attacks.jsonl (one line per attack). It appends the new line, repaints the board and the attacker's card
// (siege/board.js), and writes DIR/out/comment.md and DIR/out/result.json for the workflow to post. No AI anywhere.
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const DAILY_LIMIT = 10; // attacks per person per UTC day
const REPO = "connabyss/past-forever";

// The issue form puts the program in the first fenced code block. Without one, take the whole body if it is short.
function programFromIssue(body) {
  const m = /(```|~~~)[^\n]*\n([\s\S]*?)\n?\1/.exec(body || "");
  const src = m ? m[2] : (body || "");
  return src.replace(/\r/g, "").trim();
}

// The form's "Which AI wrote it?" box. Only a name: letters, digits and a few marks, 40 characters at most.
function aiFromIssue(body) {
  const m = /^###\s*Which AI wrote it\?\s*\n+([^\n]*)/im.exec(body || "");
  if (!m) return null;
  const name = m[1].replace(/[^A-Za-z0-9 ._+:/()-]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return !name || /^_?no response_?$/i.test(name) ? null : name;
}

// The form's "Did your AI run code to find it?" box: "bare" (it only read and reasoned), "tools" (it ran code), or
// null (not said). EsoLang-Bench's follow-up paper (arxiv.org/abs/2606.10933) found the strongest coding agents beat
// unfamiliar languages by writing Python that does the work, so the board keeps the two apart. It's the attacker's word.
const HANDS_Q = "Did your AI run code to find it?";
const HANDS = { bare: "No: bare hands, it only read and reasoned", tools: "Yes: with tools, it ran code (Python, a calculator, Past Forever itself)" };
function handsFromIssue(body) {
  const m = /^###\s*Did your AI run code to find it\?\s*\n+([^\n]*)/im.exec(body || "");
  if (!m) return null;
  const a = m[1].trim();
  return /^no\b/i.test(a) ? "bare" : /^yes\b/i.test(a) ? "tools" : null;
}

// Night Clerk, on the maintainer's PC, runs local models and opens their attacks itself, so its AI names are known.
const HOUSE_BOT = "night-clerk-bite[bot]";

function runEngine(file) {
  try {
    const out = execFileSync(process.execPath, [path.join(ROOT, "cli.js"), file, "--json"], { timeout: 40000, maxBuffer: 1 << 24 });
    return JSON.parse(out.toString());
  } catch (e) {
    // cli.js exits 1 when the program stops with an error; its JSON is still on stdout
    try { return JSON.parse(e.stdout.toString()); } catch (_) { return { lines: [], error: e.killed ? "took longer than 40 seconds" : "it crashed" }; }
  }
}

function runPython(file) {
  try {
    const out = execFileSync("python3", ["-I", path.join(__dirname, "check.py"), file], { timeout: 40000 });
    return JSON.parse(out.toString());
  } catch (e) {
    return { says: "unsupported", proof: false, detail: e.killed ? "the checker took longer than 40 seconds" : "the checker crashed" };
  }
}

// What did the engine claim? Only the first line it printed counts.
function engineClaim(r) {
  if (r.error) return { kind: "noclaim", text: "stopped: " + r.error };
  const t = (r.lines[0] && r.lines[0].text) || "";
  if (t === "never settles") return { kind: "never", text: t };
  if (t === "can't see the end") return { kind: "cantsee", text: t };
  let m = /^…(\d+)/.exec(t);
  if (m) return { kind: "settles", text: t, digits: m[1] };
  m = /^(-?\d+)$/.exec(t);
  if (m) return { kind: "settles", text: t, exact: BigInt(m[1]) };
  return { kind: "other", text: t };
}

function sameDigits(claim, py) {
  if (!py.digits) return false;
  const D = py.digits.length;
  if (claim.exact !== undefined) {
    const mod = 10n ** BigInt(D);
    return ((claim.exact % mod) + mod) % mod === BigInt(py.digits);
  }
  const n = Math.min(D, claim.digits.length);
  return claim.digits.slice(-n) === py.digits.slice(-n);
}

// held: the two agree (or the engine claimed nothing the checker can test). look: a person should look.
function verdict(claim, py) {
  const sup = py.says !== "unsupported";
  if (claim.kind === "noclaim") return { v: "noclaim", why: "Past Forever stopped without an answer, so there was nothing to break." };
  if (claim.kind === "other") return { v: "unchecked", why: "Past Forever answered, but the Siege only judges a loop's first shown answer: settles, never settles or can't see the end." };
  if (!sup) return { v: "unchecked", why: "The second checker can't read this program (its reason is below), so Past Forever's answer stands unchecked." };
  if (claim.kind === "cantsee") {
    if (py.says === "never" && py.proof) return { v: "see", why: "Past Forever can't see the end, but the second checker proves it never settles: " + py.detail + ". Showing the real answer to a loop it can't see is one of the Hall of Fame dares." };
    if (py.says === "settles" && py.proof) return { v: "see", why: "Past Forever can't see the end, but the second checker proves it settles on …" + py.digits.slice(-12) + ": " + py.detail + ". Showing the real answer to a loop it can't see is one of the Hall of Fame dares." };
    return { v: "held", why: "Past Forever didn't claim anything it couldn't back up." };
  }
  if (claim.kind === "never") {
    if (py.says === "never") return { v: "held", why: "Both say never settles. The second checker's proof: " + py.detail + "." };
    if (py.says === "settles") return { v: "look", why: "Past Forever says never settles, but in the second checker " + py.detail + "." };
    return { v: "held1", why: "Past Forever says never settles; the second checker couldn't tell either way (" + py.detail + ")." };
  }
  // settles
  if (py.says === "never") return { v: "look", why: "Past Forever says it settles, but the second checker proves it never does: " + py.detail + "." };
  if (py.says === "settles" && sameDigits(claim, py)) return { v: "held", why: "Both get the same last digits. In the second checker " + py.detail + "." };
  if (py.says === "settles") return { v: "look", why: "The two get different last digits: Python's end in …" + py.digits.slice(-12) + "." };
  return { v: "held1", why: "Past Forever says it settles; the second checker couldn't tell either way (" + py.detail + ")." };
}

const LABEL = { held: "held", held1: "held (one check)", look: "needs a look", see: "sees further", noclaim: "no claim", unchecked: "unchecked" };

function readAttacks(dir) {
  const f = path.join(dir, "attacks.jsonl");
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

function judge(src) {
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "siege-"));
  const file = path.join(tmp, "program.txt");
  fs.writeFileSync(file, src + "\n");
  const engine = runEngine(file);
  const py = runPython(file);
  fs.rmSync(tmp, { recursive: true, force: true });
  const claim = engineClaim(engine);
  return { claim, py, ...verdict(claim, py) };
}

function comment(rec, j, who) {
  const fence = "~~~";
  const head = {
    held: "**It held.**", held1: "**It held** (one check).", look: "**The two checkers disagree. A person will look.**",
    see: "**The second checker sees further than Past Forever. A person will look.**",
    noclaim: "**No claim to break.**", unchecked: "**Unchecked.**",
  }[rec.verdict];
  const card = `https://raw.githubusercontent.com/${REPO}/siege/cards/${who}.svg`;
  const lines = [
    `${head} ${j.why}`,
    "",
    fence + "text",
    "Past Forever:   " + j.claim.text.slice(0, 200),
    "Python check:   " + j.py.says + (j.py.digits ? " …" + j.py.digits.slice(-30) : "") + "  (" + j.py.detail + ")",
    fence,
  ];
  if (rec.verdict === "look" || rec.verdict === "see") {
    lines.push("", "If it checks out, you go in the [Hall of Fame](HALL_OF_FAME.md) and the sign drops to 0 with your name on it.".replace("HALL_OF_FAME.md", `https://github.com/${REPO}/blob/main/HALL_OF_FAME.md`));
  }
  lines.push(
    "",
    `Attack ${rec.n}. [The board](https://github.com/${REPO}/blob/main/siege/README.md) · [try another](https://github.com/${REPO}/issues/new?template=siege.yml)`,
    "",
    // the house isn't a person on the board, so it gets no card
    ...(who === HOUSE_BOT ? [] : ["Your card, for your own README:", "", fence + "markdown",
      `[![I laid siege to Past Forever](${card})](https://github.com/${REPO}/blob/main/siege/README.md)`, fence, ""]),
    "<sub>Automatic. The engine is forever.js; the second checker is siege/check.py, plain Python that shares no code with it. No AI decides this.</sub>",
  );
  return lines.join("\n");
}

function args() {
  const a = {};
  const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i += 2) a[v[i].replace(/^--/, "")] = v[i + 1];
  return a;
}

function main() {
  const a = args();
  const dir = a.data;
  const ai = a.issue ? aiFromIssue(fs.readFileSync(a.issue, "utf8")) : null;
  // the house is known by who opened the issue, never by the name typed in it, so an unnamed Night Clerk attack is still the house's
  const aiBy = a.who === HOUSE_BOT ? "house" : ai ? "attacker" : null;
  // how an AI found its loop only means something when an AI wrote it
  const hands = a.issue && aiBy ? handsFromIssue(fs.readFileSync(a.issue, "utf8")) : null;
  // Night Clerk keeps its real login: cleaned, it would read "night-clerk-bitebot", which an ordinary account could own
  const who = a.who === HOUSE_BOT ? HOUSE_BOT : String(a.who || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 39) || "someone";
  const out = path.join(dir, "out");
  fs.mkdirSync(out, { recursive: true });
  const attacks = readAttacks(dir);
  const now = new Date();
  // a re-run for an issue already on the ledger keeps its first verdict: no second record, no quota spent
  const seen = a.number ? attacks.find((r) => r.issue === Number(a.number)) : null;
  if (seen) {
    fs.writeFileSync(path.join(out, "comment.md"), `This issue was already judged as attack ${seen.n}: **${LABEL[seen.verdict] || seen.verdict}**. The board keeps that first verdict.\n\n<sub>Automatic.</sub>`);
    fs.writeFileSync(path.join(out, "result.json"), JSON.stringify({ verdict: seen.verdict, label: LABEL[seen.verdict], n: seen.n }));
    return;
  }
  const today = attacks.filter((r) => r.who === who && r.at.slice(0, 10) === now.toISOString().slice(0, 10)).length;
  if (who !== "the-house" && today >= DAILY_LIMIT) {
    fs.writeFileSync(path.join(out, "comment.md"), `That's ${DAILY_LIMIT} attacks today, the most the Siege runs for one person in a day. It resets at midnight UTC: come back then.\n\n<sub>Automatic.</sub>`);
    fs.writeFileSync(path.join(out, "result.json"), JSON.stringify({ verdict: "limit" }));
    return;
  }
  const src = a.issue ? programFromIssue(fs.readFileSync(a.issue, "utf8")) : fs.readFileSync(a.program, "utf8").trim();
  if (!src || src.length > 4000) {
    fs.writeFileSync(path.join(out, "comment.md"), "I couldn't find a program in this issue. Put it in the **Your loop** box (4,000 characters at most).\n\n<sub>Automatic.</sub>");
    fs.writeFileSync(path.join(out, "result.json"), JSON.stringify({ verdict: "empty" }));
    return;
  }
  const j = judge(src);
  const rec = {
    n: attacks.length + 1, at: now.toISOString(), who, issue: a.number ? Number(a.number) : null,
    ai, aiBy, ...(hands ? { hands } : {}), src: src.slice(0, 600), engine: j.claim.text.slice(0, 160), py: j.py.says, detail: String(j.py.detail).slice(0, 200), verdict: j.v,
  };
  fs.appendFileSync(path.join(dir, "attacks.jsonl"), JSON.stringify(rec) + "\n");
  fs.writeFileSync(path.join(out, "comment.md"), comment(rec, j, who));
  fs.writeFileSync(path.join(out, "result.json"), JSON.stringify({ verdict: j.v, label: LABEL[j.v], n: rec.n }));
}

module.exports = { programFromIssue, aiFromIssue, handsFromIssue, HANDS, HANDS_Q, HOUSE_BOT, engineClaim, verdict, judge, sameDigits, readAttacks, LABEL };
if (require.main === module) main();
