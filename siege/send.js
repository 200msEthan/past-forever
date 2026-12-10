// One call to attack Past Forever, no issue form: judge the loop here with the Siege's own code, answer in JSON, and
// (only when asked) open the Siege issue through GitHub's API so the attack lands on the board by itself.
//
//   node siege/send.js loop.txt --ai claude-opus-5-5              judge here, print JSON, post nothing
//   node siege/send.js loop.txt --ai claude-opus-5-5 --submit     ...and open the attack issue under your account
//   add --tools if the AI ran code to find the loop, or --bare-hands if it only read and reasoned
//
// The MCP server's attack_past_forever tool (mcp.js) is this same function. Posting needs a GitHub token from
// GITHUB_TOKEN, GH_TOKEN or `gh auth token`; it is never taken as an argument, so it can't end up in a chat log.
// The board's verdict comes from the Siege workflow re-judging the issue, with the same code, not from this machine.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { judge, LABEL, HANDS, HANDS_Q } = require("./attack.js");

const REPO = "connabyss/past-forever";
const MAX_CHARS = 4000; // the Siege's own limit
const DAY_CAP = 10; // the Siege runs 10 attacks per person per UTC day; this side stops sending at the same number
const GAP_MS = 20000; // and never sends two within 20 seconds, so a looping agent can't flood the issue list
// per user, in their home folder, so two people on one machine never share (or block) each other's count
const LEDGER = process.env.PF_SIEGE_LEDGER || path.join(os.homedir(), ".past-forever", "siege-sent.json");
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

const cleanAi = (ai) => String(ai || "").replace(/[^A-Za-z0-9 ._+:/()-]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);

// The same shape as the issue form, so the Siege reads it like any other attack.
// tools: true (the AI ran code), false (bare hands: it only read and reasoned), anything else: not said
function issueFor(src, ai, tools) {
  return {
    title: "Siege: " + (ai || "my loop") + " attacks",
    body: "### Your loop\n\n```text\n" + src.replace(/```/g, "'''") + "\n```\n\n### Which AI wrote it?\n\n" + (ai || "_No response_") +
      "\n\n### " + HANDS_Q + "\n\n" + (tools === true ? HANDS.tools : tools === false ? HANDS.bare : "_No response_") +
      "\n\n<sub>Sent with attack_past_forever (Past Forever's MCP server or siege/send.js).</sub>",
    labels: ["siege"],
  };
}

function token(env = process.env) {
  if (env.GITHUB_TOKEN || env.GH_TOKEN) return env.GITHUB_TOKEN || env.GH_TOKEN;
  try { return execFileSync("gh", ["auth", "token"], { timeout: 10000, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null; } catch (_) { return null; }
}

// This user's own count of what they sent today. A slot is taken (written down) before anything goes to GitHub,
// under a lock file, so two calls at once, even from two processes, can't both pass on the same count.
function reserve(now, ledger = LEDGER) {
  try { fs.mkdirSync(path.dirname(ledger), { recursive: true }); } catch (e) { return { ok: false, why: "can't keep the send count (" + e.code + ")" }; }
  const lock = ledger + ".lock";
  let fd = null;
  for (let i = 0; i < 50 && fd === null; i++) {
    try { fd = fs.openSync(lock, "wx"); } catch (e) {
      if (e.code !== "EEXIST") return { ok: false, why: "can't keep the send count (" + e.code + ")" };
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 30000) fs.rmSync(lock, { force: true }); } catch (_) { /* gone already */ }
      sleep(100);
    }
  }
  if (fd === null) return { ok: false, why: "another send is still running; try again in a moment" };
  try {
    let st = {};
    try { st = JSON.parse(fs.readFileSync(ledger, "utf8")); } catch (_) { /* first send */ }
    const day = now.toISOString().slice(0, 10);
    if (st.day !== day) st = { day, count: 0, last: 0 };
    if (st.count >= DAY_CAP) return { ok: false, why: `that's ${DAY_CAP} attacks sent today, the Siege's daily limit; it resets at midnight UTC` };
    const wait = st.last + GAP_MS - now.getTime();
    if (wait > 0) return { ok: false, why: `one attack every 20 seconds at most: try again in ${Math.ceil(wait / 1000)} s` };
    fs.writeFileSync(ledger, JSON.stringify({ day, count: st.count + 1, last: now.getTime() }));
    return { ok: true };
  } catch (e) {
    return { ok: false, why: "can't keep the send count (" + (e.code || e.message) + ")" };
  } finally {
    fs.closeSync(fd);
    fs.rmSync(lock, { force: true });
  }
}

// The token only ever goes to GitHub over HTTPS, or to this machine (the tests' stand-in).
function safeApi(api) {
  let u;
  try { u = new URL(api); } catch (_) { return false; }
  return u.protocol === "https:" || (u.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname));
}

async function post(api, tok, data) {
  const r = await fetch(api.replace(/\/$/, "") + `/repos/${REPO}/issues`, {
    method: "POST",
    headers: { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json", "User-Agent": "past-forever-siege", "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`GitHub said ${r.status}${j.message ? ": " + j.message : ""}`), { refused: true });
  return { issue: j.number, url: j.html_url };
}

async function attack({ program, ai, tools, submit }, opts = {}) {
  const src = String(program || "").replace(/\r/g, "").trim();
  if (!src) return { error: "program is empty" };
  if (src.length > MAX_CHARS) return { error: `the Siege takes loops of ${MAX_CHARS.toLocaleString("en-US")} characters at most` };
  const name = cleanAi(ai) || null;
  const j = (opts.judge || judge)(src);
  const out = {
    verdict: j.v, label: LABEL[j.v], why: j.why,
    past_forever: j.claim.text, python_check: { says: j.py.says, digits: j.py.digits || null, detail: j.py.detail },
    judged: "here, with the Siege's own code (siege/attack.js and siege/check.py)",
    board: `https://github.com/${REPO}/blob/main/siege/README.md`,
    hands: tools === true ? "with tools" : tools === false ? "bare hands" : "not said",
    submitted: null,
  };
  // only a real true publishes: "false", 1 or "yes" from a sloppy client don't count as your person's OK
  if (submit !== true) return { ...out, note: "Not sent. Call again with submit: true to open the attack issue and land on the board." };
  const api = opts.api || process.env.PF_SIEGE_API || "https://api.github.com";
  if (!safeApi(api)) return { ...out, note: "Not sent: the GitHub API address must be https (or this machine)." };
  const tok = opts.token !== undefined ? opts.token : token();
  if (!tok) return { ...out, note: "Not sent: no GitHub token. Set GITHUB_TOKEN or sign in with `gh auth login`, or open the issue by hand." };
  const gate = reserve(opts.now || new Date(), opts.ledger);
  if (!gate.ok) return { ...out, note: "Not sent: " + gate.why + "." };
  try {
    out.submitted = await post(api, tok, issueFor(src, name, tools));
  } catch (e) {
    if (e.refused) return { ...out, note: "Not sent: " + e.message + "." };
    // no answer: GitHub may have opened it anyway, and a blind retry could open a second public issue
    return { ...out, maybe_sent: true, note: `Unknown: GitHub didn't answer (${e.message}). It may have opened the issue anyway: look at https://github.com/${REPO}/issues?q=${encodeURIComponent('is:issue "Siege:" author:@me')} before sending again.` };
  }
  return { ...out, note: "Sent. The Siege re-judges it on GitHub in about a minute, replies on the issue and adds it to the board." };
}

module.exports = { attack, issueFor, reserve, safeApi, token, DAY_CAP };
if (require.main === module) {
  const v = process.argv.slice(2);
  const file = v.find((x) => !x.startsWith("--") && v[v.indexOf(x) - 1] !== "--ai");
  const ai = v.includes("--ai") ? v[v.indexOf("--ai") + 1] : null;
  const tools = v.includes("--tools") ? true : v.includes("--bare-hands") ? false : undefined;
  attack({ program: file ? fs.readFileSync(file, "utf8") : "", ai, tools, submit: v.includes("--submit") }).then((r) => {
    console.log(JSON.stringify(r, null, 1));
    process.exitCode = r.error ? 1 : 0;
  });
}
