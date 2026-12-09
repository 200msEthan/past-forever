// The Past Forever Census: every small loop of a few shapes, run through Past Forever and checked again in plain
// Python. The ones that stump Past Forever are the headline, and the ones nobody can prove are the holdouts.
//
//   node census/census.js DATA_DIR [OPEN_ISSUES_JSON]
//
// DATA_DIR holds the last census (census.json, knockouts.jsonl) and gets the new one: census.json, census.svg,
// census-phone.svg, HOLDOUTS.md, families/<family>.md, knockouts.jsonl and, when the second checker sees further than
// the engine on a kind of loop no open Siege issue covers yet, out/census_issue.md for the workflow to open.
// OPEN_ISSUES_JSON is the open Siege issues ([{number, body}]) so a kind of loop that already has one isn't asked twice.
// Env: RUN_URL (this run's page) and COMMIT (the engine's commit), for the links. No AI and no network.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { engineClaim, verdict } = require("../siege/attack.js");
const { esc, cut, num, text, grid, sun, C, FONT } = require("../siege/board.js");
const { FAMILIES, loops } = require("./families.js");
const { issueShapes: houseShapes } = require("../siege/house.js");

const ROOT = path.join(__dirname, "..");
const REPO = "connabyss/past-forever";
const BLOB = `https://github.com/${REPO}/blob`;
const PLAY = (src) => "https://connabyss.github.io/past-forever/#code=" + encodeURIComponent(src + "\nwhy x");
const ISSUE = (n) => `https://github.com/${REPO}/issues/${n}`;
const CRACK = (l) => `https://github.com/${REPO}/issues/new?` + new URLSearchParams({ template: "census.yml", title: "Census: " + l.id, loop: l.src }).toString();
const BRANCH = (f) => `${BLOB}/census/${f}`;

// The one word each loop gets.
//   decided  Past Forever answered and the second checker agrees or can't tell
//   seen     Past Forever can't see the end, but the second checker proves it never settles (the engine must learn it)
//   open     Past Forever can't see the end and nothing here proves it either way: a holdout
//   cracked  a holdout a person proved (census/cracked.json, each with its issue)
//   alarm    the two checkers disagree: a possible break
//   notnum   Past Forever stopped: not an endless whole number (like a fraction with 2 or 5 underneath)
//   failed   the engine or the checker crashed or ran out of time: the count stops rather than guess
//   other    anything else (the engine answered something the Siege doesn't judge)
function status(claim, py, v) {
  if (v === "look") return "alarm";
  if (v === "see") return "seen";
  if (claim.kind === "noclaim") return /does not go into/.test(claim.text) ? "notnum" : "failed";
  if (claim.kind === "cantsee") return "open";
  if (claim.kind === "settles" || claim.kind === "never") return "decided";
  return "other";
}

function run(file, args, timeout) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, maxBuffer: 1 << 24 }, (err, stdout) => resolve({ err, out: String(stdout || "") }));
  });
}

// the same two checkers the Siege runs (siege/attack.js), side by side
async function judgeOne(l, tmp) {
  const f = path.join(tmp, l.id.replace(/[^A-Za-z0-9]/g, "_") + ".txt");
  fs.writeFileSync(f, l.src + "\n");
  const [e, p] = await Promise.all([
    run(process.execPath, [path.join(ROOT, "cli.js"), f, "--json"], 40000),
    run("python3", ["-I", path.join(ROOT, "siege", "check.py"), f], 40000),
  ]);
  let engine, py;
  try { engine = JSON.parse(e.out); } catch (_) { engine = { lines: [], error: e.err && e.err.killed ? "took longer than 40 seconds" : "it crashed" }; }
  try { py = JSON.parse(p.out); } catch (_) { py = { says: "unsupported", proof: false, crashed: true, detail: p.err && p.err.killed ? "the checker took longer than 40 seconds" : "the checker crashed" }; }
  const claim = engineClaim(engine);
  const j = verdict(claim, py);
  return {
    id: l.id, fam: l.fam, src: l.src, status: py.crashed ? "failed" : status(claim, py, j.v), verdict: j.v,
    pf: claim.text.slice(0, 200), pfWhy: String((engine.lines[0] && engine.lines[0].why) || engine.error || "").slice(0, 400),
    py: py.says, pyProof: !!py.proof, pyDigits: py.digits || null, pyDetail: String(py.detail || "").slice(0, 200),
  };
}

async function judgeAll(list, jobs = Math.max(1, os.cpus().length)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "census-"));
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await judgeOne(list[i], tmp);
    }
  }));
  fs.rmSync(tmp, { recursive: true, force: true });
  return out;
}

// a kind of loop: the program with its numbers taken out (the same shape the house uses)
const shape = (src) => src.trim().replace(/\d+/g, "N");

// open Siege issues -> the kinds of loop they already cover, and the first issue that shows each
function issueShapes(issues) {
  const m = new Map();
  for (const is of issues || []) {
    for (const s of houseShapes([is])) if (!m.has(s)) m.set(s, is.number);
  }
  return m;
}

// Put it all together: statuses, people's cracks, links to issues, what moved since the last census.
function tally(rows, { cracked = [], issues = [], before = null, at, commit, runUrl }) {
  const byCrack = new Map(cracked.map((c) => [c.id, c]));
  const shapes = issueShapes(issues);
  const fresh = new Map(); // new kinds of loop for one issue
  for (const r of rows) {
    const c = byCrack.get(r.id);
    if (c && (r.status === "open" || r.status === "seen")) Object.assign(r, { status: "cracked", crackedBy: c.who, issue: c.issue });
    if (r.status === "seen" || r.status === "alarm") {
      const s = shape(r.src);
      if (shapes.has(s)) r.issue = shapes.get(s);
      else if (!fresh.has(s)) fresh.set(s, r);
    }
  }
  const was = new Map(((before && before.loops) || []).map((r) => [r.id, r.status]));
  const knocked = rows.filter((r) => r.status === "decided" && ["open", "seen", "cracked"].includes(was.get(r.id)))
    .map((r) => ({ at, id: r.id, src: r.src, from: was.get(r.id), pf: r.pf, commit, run: runUrl }));
  const counts = { loops: rows.length };
  for (const k of ["decided", "seen", "open", "cracked", "alarm", "notnum", "other"]) counts[k] = rows.filter((r) => r.status === k).length;
  counts.double = rows.filter((r) => r.status === "decided" && r.verdict === "held").length;
  const fams = FAMILIES.map((f) => {
    const rs = rows.filter((r) => r.fam === f.id);
    const c = { id: f.id, title: f.title, loops: rs.length };
    for (const k of ["decided", "seen", "open", "cracked", "alarm", "notnum", "other"]) c[k] = rs.filter((r) => r.status === k).length;
    return c;
  });
  return { at, commit, run: runUrl, counts, families: fams, loops: rows, knocked, fresh: [...fresh.values()] };
}

// ---------- the board (SVG) ----------

// plain words for each status, the same on the board and the pages
const WORD = { decided: "Past Forever solved it", seen: "our checker proved it", cracked: "a person proved it", open: "undecided", alarm: "the checkers disagree", notnum: "not allowed (÷ 2 or 5)", other: "other" };
const BAR = [["decided", C.mint], ["seen", C.cyan], ["cracked", C.white], ["open", C.mag], ["alarm", "#ffd23c"], ["notnum", C.line], ["other", C.dim]];

function bar(x, y, w, h, f) {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${C.line}"/>`;
  let at = x;
  for (const [k, col] of BAR) {
    if (!f[k]) continue;
    const ww = (f[k] / f.loops) * w;
    s += `<rect x="${at.toFixed(1)}" y="${y}" width="${ww.toFixed(1)}" height="${h}" fill="${col}"${k === "notnum" ? ' fill-opacity="0.6"' : ""}/>`;
    at += ww;
  }
  return s;
}

const rule = (src) => src.split("\n")[1].replace(/^forever:\s*/, "");
const from = (src) => src.split("\n")[0].replace(/^x\s*=\s*/, "");
const answer = (r) => {
  if (r.status === "cracked") return `proved by @${r.crackedBy} (issue #${r.issue})`;
  if (r.py === "never" && r.pyProof) return "the answer: never settles (proved in Python)";
  if (r.py === "settles" && r.pyProof && r.pyDigits) return `the answer: settles on …${r.pyDigits.slice(-10)} (proved in Python)`;
  if (r.py === "settles" && r.pyDigits) return `checker's guess: settles on …${r.pyDigits.slice(-10)} (not a proof)`;
  return r.pyDetail && /2 or 5/.test(r.pyDetail) ? "it divides by even numbers that cancel: no tool here decides it" : "no tool here decides it";
};
// what stumps Past Forever: everything it says "can't see the end" to, proved by someone else or not
const stumped = (c) => c.seen + c.open + c.cracked;
const tried = (c) => c.loops - c.notnum;   // the loops that are numbers at all

function board(t, wide) {
  const W = wide ? 1600 : 800;
  const L = wide ? 80 : 40, R = W - L;
  const c = t.counts;
  const holdouts = t.loops.filter((r) => r.status === "open");
  const parts = [];
  let y;
  // the sun brags about coverage: the share of real loops Past Forever solves on its own (rounded down, never up)
  const pct = tried(c) ? Math.floor((1000 * c.decided) / tried(c)) / 10 : 0;
  const sunLabel = { top: "IT SOLVES", big: pct.toFixed(1) + "%", size: 56, color: C.mint };
  const others = c.seen + c.cracked;      // Past Forever can't, but they're proved another way
  const line2 = `Past Forever solves ${num(c.decided)} of ${num(tried(c))}.` + (others ? ` ${num(others)} more are proved another way.` : "");
  if (wide) {
    parts.push(text(L, 110, "THE PAST FOREVER CENSUS", 56, C.mint, 'font-weight="bold"'));
    parts.push(text(L, 172, "Some loops run forever and still have an answer.", 26, C.white, 'font-weight="bold"'));
    parts.push(text(L, 210, line2, 26, C.white, 'font-weight="bold"'));
    parts.push(text(L, 258, "Numbers here have digits that run forever to the left, like …918212890625.", 19, C.dim));
    parts.push(text(L, 286, "A loop settles when its last digits stop changing: start at x = 5, then forever", 19, C.dim));
    parts.push(text(L, 314, "x = x × x, and they settle on …918212890625. Or they never stop: never settles.", 19, C.dim));
    parts.push(text(L + 470, 378, c.open ? (c.open === 1 ? "Nobody has decided this one yet. Can you?" : `Nobody has decided these ${num(c.open)} yet. Can you?`) : "Every loop here is decided. Bigger shapes next.", 20, C.white));
    parts.push(`<rect x="${L}" y="340" width="440" height="58" rx="6" fill="none" stroke="${C.mag}" stroke-width="3"/>`);
    parts.push(text(L + 220, 378, c.open ? (c.open === 1 ? "> CRACK THE LAST ONE" : `> CRACK THE LAST ${num(c.open)}`) : "> TEACH IT MORE", 22, C.mag, 'text-anchor="middle" font-weight="bold"'));
    parts.push(sun(1310, 215, 120, 0, sunLabel));
    y = 490;
  } else {
    parts.push(text(L, 76, "THE PAST FOREVER", 46, C.mint, 'font-weight="bold"'));
    parts.push(text(L, 130, "CENSUS", 46, C.mint, 'font-weight="bold"'));
    parts.push(text(L, 184, "Some loops run forever and", 24, C.white, 'font-weight="bold"'));
    parts.push(text(L, 216, "still have an answer.", 24, C.white, 'font-weight="bold"'));
    parts.push(sun(400, 420, 120, 0, sunLabel));
    parts.push(text(400, 640, `Past Forever solves ${num(c.decided)} of ${num(tried(c))}.`, 22, C.white, 'text-anchor="middle"'));
    parts.push(text(400, 672, c.open ? `Nobody has decided ${num(c.open)}. Can you?` : "Every one here is decided.", 22, C.white, 'text-anchor="middle"'));
    ["Digits here run forever to the left,", "like …918212890625. A loop settles", "when its last digits stop changing."]
      .forEach((s, i) => parts.push(text(400, 716 + i * 28, s, 18, C.dim, 'text-anchor="middle"')));
    parts.push(`<rect x="${L}" y="816" width="${W - 2 * L}" height="58" rx="6" fill="none" stroke="${C.mag}" stroke-width="3"/>`);
    parts.push(text(400, 854, c.open ? (c.open === 1 ? "> CRACK THE LAST ONE" : `> CRACK THE LAST ${num(c.open)}`) : "> TEACH IT MORE", 24, C.mag, 'text-anchor="middle" font-weight="bold"'));
    y = 950;
  }
  const stats = [
    [num(tried(c)), "loops tried", `${FAMILIES.length} shapes, small numbers`, C.cyan],
    [num(c.decided), "Past Forever solved", `${num(c.double)} double-checked in Python`, C.mint],
    [num(c.seen + c.cracked), "proved another way", others ? "Past Forever must learn these" : "none: it solves them itself", C.cyan],
    [num(c.open), "undecided", c.open ? "no tool here decides them" : "every answer here is known", c.open ? C.mag : C.mint],
  ];
  stats.forEach(([n, a, b, col], i) => {
    const x = wide ? L + i * 370 : L + (i % 2) * 370;
    const yy = wide ? y : y + Math.floor(i / 2) * 130;
    parts.push(text(x, yy, n, wide ? 50 : 44, col, 'font-weight="bold"'));
    parts.push(text(x, yy + 44, a, 20, C.white));
    parts.push(text(x, yy + 72, b, 17, C.dim));
  });
  y += wide ? 130 : 260;
  if (c.alarm) {
    parts.push(text(L, y, `⚠ ${c.alarm} loop${c.alarm === 1 ? "" : "s"} where the two checkers disagree: a person is looking`, 22, "#ffd23c", 'font-weight="bold"'));
    y += 50;
  }
  parts.push(`<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 46;
  parts.push(text(L, y, "SHAPE BY SHAPE", 22, C.mint, 'font-weight="bold"'));
  y += 20;
  const legend = [["Past Forever solved it", C.mint], ["our checker proved it", C.cyan], ["a person proved it", C.white], ["undecided", C.mag], ["not allowed (÷ 2 or 5)", C.line]];
  let lx = L;
  for (const [s, col] of legend) {
    const w = 24 + s.length * 10 + 30;
    if (lx + w > R + 30) { lx = L; y += 30; }
    parts.push(`<rect x="${lx}" y="${y + 6}" width="16" height="16" fill="${col}"/>`);
    parts.push(text(lx + 24, y + 21, s, 16, C.dim));
    lx += w;
  }
  y += 50;
  for (const f of t.families) {
    const k = stumped(f);
    const right = f.open ? `${num(f.open)} undecided` : k ? `${num(k)} proved elsewhere` : "all solved";
    const col = f.open ? C.mag : k ? C.cyan : C.mint;
    const fam = FAMILIES.find((x) => x.id === f.id);
    if (wide) {
      parts.push(text(L, y + 12, fam.rule, 20, C.white));
      parts.push(text(L, y + 36, fam.note, 15, C.dim));
      parts.push(bar(620, y + 4, 620, 26, f));
      parts.push(text(R, y + 24, right, 20, col, 'text-anchor="end" font-weight="bold"'));
      y += 58;
    } else {
      parts.push(text(L, y + 18, fam.rule, 19, C.white));
      parts.push(text(R, y + 18, right, 18, col, 'text-anchor="end" font-weight="bold"'));
      parts.push(text(L, y + 42, fam.note, 15, C.dim));
      parts.push(bar(L, y + 52, W - 2 * L, 20, f));
      y += 96;
    }
  }
  y += 10;
  parts.push(`<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 46;
  // what stumps it: nobody's proved first, then the rest, one of each kind first (family + its first number), so the
  // list shows the spread, not one shape eight times
  const pool = holdouts.concat(t.loops.filter((r) => r.status === "seen" || r.status === "cracked"));
  const seenKind = new Set();
  const spread = [];
  for (const key of [(r) => r.fam, (r) => r.id.split(",")[0]]) {
    for (const r of pool) { const k = key(r); if (!seenKind.has(k) && !spread.includes(r)) { seenKind.add(k); spread.push(r); } }
  }
  const show = spread.concat(pool.filter((r) => !spread.includes(r))).slice(0, wide ? 8 : 6);
  parts.push(text(L, y, c.open ? `THE LAST ${num(holdouts.length)}: NOBODY HAS DECIDED THESE` + (show.length < pool.length ? ` (${show.length} shown)` : "") : `WHAT STUMPS IT (${show.length} of ${num(pool.length)})`, 22, C.mint, 'font-weight="bold"'));
  y += 44;
  if (!show.length) { parts.push(text(L, y, "Nothing. Past Forever solves every loop here. Time for bigger numbers.", 22, C.dim)); y += 44; }
  for (const r of show) {
    const tag = r.status === "open" ? ["open", C.mag] : r.status === "cracked" ? ["cracked", C.white] : ["known", C.cyan];
    if (wide) {
      parts.push(text(L, y, rule(r.src), 22, C.white));
      parts.push(text(L + 380, y, "start " + from(r.src), 20, C.dim));
      parts.push(text(L + 560, y, cut(answer(r), 64), 20, C.dim));
      parts.push(text(R, y, tag[0], 22, tag[1], 'text-anchor="end" font-weight="bold"'));
      y += 44;
    } else {
      parts.push(text(L, y, cut(rule(r.src), 26), 21, C.white));
      parts.push(text(L + 360, y, "start " + from(r.src), 18, C.dim));
      parts.push(text(R, y, tag[0], 21, tag[1], 'text-anchor="end" font-weight="bold"'));
      parts.push(text(L, y + 28, cut(answer(r), 64), 16, C.dim));
      y += 66;
    }
  }
  y += 16;
  parts.push(`<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 46;
  const ko = (t.history || []).slice(-5).reverse();
  parts.push(text(L, y, "LATEST KNOCKOUTS", 22, C.mint, 'font-weight="bold"'));
  y += 44;
  if (!ko.length) {
    parts.push(text(L, y, "None yet. Teach forever.js a rule that solves one of the", 20, C.dim));
    parts.push(text(L, y + 30, "stumpers, and it lands here with your commit on the next count.", 20, C.dim));
    y += 74;
  }
  for (const k of ko) {
    parts.push(text(L, y, `${k.at.slice(0, 10)}  ${cut(rule(k.src), wide ? 34 : 22)}`, 20, C.white));
    if (wide) parts.push(text(L + 640, y, cut(k.pf, 40), 20, C.dim));
    parts.push(text(R, y, k.commit ? k.commit.slice(0, 7) : "", 20, C.cyan, 'text-anchor="end"'));
    y += 40;
  }
  y += 30;
  const foot = wide ? [
    `Counted ${t.at.slice(0, 10)}${t.commit ? " at commit " + t.commit.slice(0, 7) : ""}. Our checker is siege/check.py, plain Python that shares no code with`,
    `Past Forever. ${num(c.notnum)} more loops aren't allowed: they divide by a 2 or a 5. No AI decides anything.`,
  ] : [
    `Counted ${t.at.slice(0, 10)}. Our checker is plain`,
    "Python (siege/check.py). No AI decides anything.",
  ];
  foot.forEach((s, i) => parts.push(text(L, y + i * 30, s, 18, C.dim)));
  const H = y + foot.length * 30 + 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">` +
    `<rect width="${W}" height="${H}" fill="${C.bg}"/>` + grid(W, H, 40) + parts.join("") + "</svg>\n";
}

// ---------- the pages (Markdown, every loop linked) ----------

const LABEL = { ...WORD, open: "**undecided**", alarm: "**the checkers disagree**" };
const code = (s) => "`" + s.replace(/`/g, "") + "`";
const one = (src) => src.split("\n").slice(0, 2).join("; ");

function rowLinks(r) {
  const l = [`[run it](${PLAY(r.src)})`];
  if (r.issue) l.push(`[#${r.issue}](${ISSUE(r.issue)})`);
  if (r.status === "open") l.push(`[crack it](${CRACK(r)})`);
  return l.join(" · ");
}

function python(r) {
  if (r.py === "never") return `never settles, proved: ${r.pyDetail}`;
  if (r.py === "settles" && r.pyProof) return `settles on …${(r.pyDigits || "").slice(-12)}, proved: ${r.pyDetail}`;
  if (r.py === "settles") return `settles on …${(r.pyDigits || "").slice(-12)}? (a guess, not a proof)`;
  if (r.py === "unsupported") return `can't read it: ${r.pyDetail}`;
  return r.pyDetail;
}

function holdoutsPage(t) {
  const h = t.loops.filter((r) => r.status === "open");
  const s = t.loops.filter((r) => r.status === "seen");
  const c = t.loops.filter((r) => r.status === "cracked");
  const table = (rs) => ["| loop | Past Forever | our checker | |", "|---|---|---|---|", ...rs.map((r) => `| ${code(one(r.src))} | ${r.pf} | ${python(r)} | ${rowLinks(r)} |`)];
  const out = [
    "# What stumps Past Forever",
    "",
    "Some loops run forever and still have an answer. The numbers here have digits that run forever to the left, like",
    "…918212890625, and a loop **settles** when its last digits stop changing (start at `x = 5`, then `forever: x = x × x`,",
    "and they settle on …918212890625). If they never stop, it **never settles**.",
    "",
    `Past Forever solved ${num(t.counts.decided)} of the ${num(t.counts.loops)} loops in the census. **${num(stumped(t.counts))} stump it**: it says "can't see the end".`,
    `Counted ${t.at.slice(0, 10)}` + (t.run ? ` ([the run](${t.run}))` : "") + ".",
    "",
    "Crack one and your name goes on it, in the census and in the [Hall of Fame](" + `${BLOB}/main/HALL_OF_FAME.md` + ") under Finds:",
    "",
    "- **Prove it by hand**: press *crack it* and show the answer with your reasoning. A person checks it.",
    "- **Teach the engine**: a pull request that adds a rule to forever.js which solves it. The next count lists it under",
    "  knockouts with your commit. The referee checks a big sample of loops, which catches most wrong rules but isn't a",
    "  guarantee, so the pull request also shows why the rule is right.",
    "",
    `## Undecided (${num(h.length)})`,
    "",
    "Past Forever can't see the end, and our checker ([siege/check.py](" + `${BLOB}/main/siege/check.py` + ")) can't prove an answer either.",
    "",
    ...(h.length ? table(h) : ["None right now."]),
    "",
    `## Our checker proved these, Past Forever can't yet (${num(s.length)})`,
    "",
    "The answer is known (the proof is in the table), so here the job is teaching forever.js the rule.",
    "",
    ...(s.length ? table(s) : ["None right now."]),
    "",
    `## A person proved these (${num(c.length)})`,
    "",
    "Holdouts someone cracked by hand, each with the issue that shows the proof.",
    "",
    ...(c.length ? ["| loop | proved by | issue |", "|---|---|---|", ...c.map((r) => `| ${code(one(r.src))} | @${r.crackedBy} | [#${r.issue}](${ISSUE(r.issue)}) |`)] : ["None yet."]),
    "",
    "Shape by shape: " + t.families.map((f) => `[${f.id}](families/${f.id}.md)`).join(" · ") + ". How it works: [census/README.md](" + `${BLOB}/main/census/README.md` + ").",
    "",
  ];
  return out.join("\n");
}

function familyPage(t, f) {
  const rs = t.loops.filter((r) => r.fam === f.id);
  const c = t.families.find((x) => x.id === f.id);
  return [
    `# ${f.title}`,
    "",
    `${c.loops} loops: Past Forever solved ${c.decided}, our checker proved ${c.seen} more, ${c.cracked} a person proved, ${c.open} undecided, and ${c.notnum} aren't allowed (they divide by a 2 or a 5)` +
      (c.alarm ? `. **The two checkers disagree on ${c.alarm}**` : "") + `. Counted ${t.at.slice(0, 10)}` + (t.run ? ` ([the run](${t.run}))` : "") + ".",
    "",
    "Every *run it* link opens the loop in the playground with `why x`, so you see the rule behind each answer.",
    "",
    "| loop | census | Past Forever | why | our checker | |",
    "|---|---|---|---|---|---|",
    ...rs.map((r) => `| ${code(one(r.src))} | ${LABEL[r.status]}${r.crackedBy ? " (@" + r.crackedBy + ")" : ""} | ${r.pf} | ${r.status === "notnum" ? "" : r.pfWhy.replace(/\|/g, "/").slice(0, 160)} | ${python(r)} | ${rowLinks(r)} |`),
    "",
    "[Everything that stumps Past Forever](../HOLDOUTS.md)",
    "",
  ].join("\n");
}

function issueText(t) {
  const lines = ["The census found kinds of loop where our second checker proves an answer Past Forever can't see (or the two disagree). One example of each:", ""];
  for (const r of t.fresh) {
    lines.push(`Loop ${code(r.id)}: ${r.status === "alarm" ? "**the two checkers disagree**" : (r.py === "settles" ? "Past Forever can't see the end, but our checker proves it settles" : "Past Forever can't see the end, but our checker proves it never settles")}.`, "",
      "~~~text", r.src, "~~~", "", "~~~text", "Past Forever:   " + r.pf, "Python check:   " + r.py + "  (" + r.pyDetail + ")", "~~~", "");
  }
  lines.push(`Every loop of these shapes is in [the census](${BRANCH("HOLDOUTS.md")}). Teaching forever.js the rule knocks them all out.`, "",
    "<sub>Automatic, from census/census.js" + (t.run ? ` ([run](${t.run}))` : "") + ". No AI decides this.</sub>");
  return lines.join("\n");
}

function readJson(f, dflt) {
  try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (_) { return dflt; }
}

function write(dir, t) {
  fs.mkdirSync(path.join(dir, "families"), { recursive: true });
  fs.mkdirSync(path.join(dir, "out"), { recursive: true });
  const kf = path.join(dir, "knockouts.jsonl");
  for (const k of t.knocked) fs.appendFileSync(kf, JSON.stringify(k) + "\n");
  t.history = fs.existsSync(kf) ? fs.readFileSync(kf, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const { fresh, history, knocked, ...keep } = t;
  fs.writeFileSync(path.join(dir, "census.json"), JSON.stringify(keep) + "\n");
  fs.writeFileSync(path.join(dir, "census.svg"), board(t, true));
  fs.writeFileSync(path.join(dir, "census-phone.svg"), board(t, false));
  fs.writeFileSync(path.join(dir, "HOLDOUTS.md"), holdoutsPage(t));
  for (const f of FAMILIES) fs.writeFileSync(path.join(dir, "families", f.id + ".md"), familyPage(t, f));
  if (t.fresh.length) fs.writeFileSync(path.join(dir, "out", "census_issue.md"), issueText(t));
}

// judge is the two checkers; a test passes a stand-in so it can force a crash
async function main(args = process.argv.slice(2), judge = judgeAll) {
  const [dir, issuesFile] = args;
  const before = readJson(path.join(dir, "census.json"), null);
  const rows = await judge(loops());
  const failed = rows.filter((r) => r.status === "failed");
  if (failed.length) throw new Error(`the engine or the checker crashed or ran out of time on ${failed.length} loops, so nothing was written: ` + failed.slice(0, 10).map((r) => `${r.id} (${r.pfWhy} / ${r.pyDetail})`).join(", "));
  const t = tally(rows, {
    cracked: readJson(path.join(__dirname, "cracked.json"), []), issues: issuesFile ? readJson(issuesFile, []) : [], before,
    at: new Date().toISOString(), commit: process.env.COMMIT || null, runUrl: process.env.RUN_URL || null,
  });
  write(dir, t);
  const c = t.counts;
  console.log(`census: ${c.loops} loops, ${c.decided} decided, ${c.seen} our checker proved, ${c.open} nobody's proved, ${c.cracked} cracked, ${c.alarm} disagree, ${c.notnum} not numbers; ${t.knocked.length} knocked out since last time; ${t.fresh.length} new kinds for an issue`);
}

module.exports = { main, status, shape, issueShapes, tally, board, holdoutsPage, familyPage, issueText, judgeAll, write, PLAY, CRACK };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
