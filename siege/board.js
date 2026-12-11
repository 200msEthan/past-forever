// The Siege board: paints the README's live board and every attacker's card as SVG, from attacks.jsonl and the
// sign's stats.json (the "days without being broken" count, the same one the profile's black sun reads).
//
//   node siege/board.js DATA_DIR SIGN_STATS_JSON
//
// Writes DATA_DIR/board.svg (wide), DATA_DIR/board-phone.svg (tall), DATA_DIR/cards/<login>.svg and
// DATA_DIR/stats.json. Plain SVG text, no dependencies, colors from the profile's black sun.
"use strict";
const fs = require("fs");
const path = require("path");
const { readAttacks } = require("./attack.js");

const C = { bg: "#060a08", grid: "#0e1e14", line: "#1e4630", mint: "#96ffc8", dim: "#5a8269", mag: "#ff3caa", cyan: "#3cdcff", white: "#e1f0e6" };
const FONT = "DejaVu Sans Mono, Menlo, Consolas, monospace";
const HOUSE = "the-house";
// house provenance comes from the ledger (attack.js sets it from the real GitHub login), never from a spelling of a name
const isHouse = (r) => (r.aiBy ? r.aiBy === "house" : r.who === HOUSE);
const isDice = (r) => r.who === HOUSE && isHouse(r) && (!r.ai || r.ai === DICE);
const DICE = "the house's dice"; // the nightly random loops: no AI at all
const NONE = "no AI named";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const num = (n) => n.toLocaleString("en-US");
const baseText = (x, y, s, size, fill, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;

const text = baseText;

function grid(w, h, step) {
  let g = "";
  for (let x = 0; x <= w; x += step) g += `<line x1="${x}" y1="0" x2="${x}" y2="${h}"/>`;
  for (let y = 0; y <= h; y += step) g += `<line x1="0" y1="${y}" x2="${w}" y2="${y}"/>`;
  return `<g stroke="${C.grid}" stroke-width="1">${g}</g>`;
}

// The black sun: a dark disc with a ring of rays. One ray in five is magenta; the count sits in the middle.
// label (optional) replaces the day count with any two lines, for the census: { top, big, color }
function sun(cx, cy, r, days, label, min = 0) {
  let rays = "";
  for (let k = 0; k < 60; k++) {
    const t = (k / 60) * 2 * Math.PI, len = 14 + (k % 3) * 9;
    const x1 = cx + Math.cos(t) * (r + 8), y1 = cy + Math.sin(t) * (r + 8);
    const x2 = cx + Math.cos(t) * (r + 8 + len), y2 = cy + Math.sin(t) * (r + 8 + len);
    rays += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${k % 5 ? C.mint : C.mag}" stroke-width="2"/>`;
  }
  let halo = "";
  for (let i = 1; i <= 6; i++) halo += `<circle cx="${cx}" cy="${cy}" r="${r + 40 + i * 14}" fill="none" stroke="${C.mint}" stroke-opacity="${(0.12 - i * 0.017).toFixed(3)}"/>`;
  const big = label ? label.big : days === null ? "never" : `${days} day${days === 1 ? "" : "s"}`;
  const top = label ? label.top : days === null ? "BROKEN" : "UNBROKEN";
  return halo + rays + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#000" stroke="${C.mint}" stroke-width="3"/>` +
    text(cx, cy - (label ? 38 : 14), top, Math.max(min, (label && label.topSize) || 22), C.mint, 'text-anchor="middle" font-weight="bold"') +
    text(cx, cy + (label ? 42 : 26), big, Math.max(min, label && label.size || 34), label && label.color || C.white, 'text-anchor="middle" font-weight="bold"');
}

function summarize(attacks, sign) {
  const people = new Map();
  for (const r of attacks) {
    if (isHouse(r)) continue; // the house's own attacks, random or from its models
    const p = people.get(r.who) || { who: r.who, attacks: 0, looks: 0, held: 0 };
    p.attacks++;
    if (r.verdict === "look" || r.verdict === "see") p.looks++;
    if (r.verdict === "held" || r.verdict === "held1") p.held++;
    people.set(r.who, p);
  }
  const ais = new Map();
  for (const r of attacks) {
    const name = r.ai || (isDice(r) ? DICE : NONE);
    // a model the house ran and the same name typed by people are two rows: one is known, the other is their word
    const house = isHouse(r);
    // a typed "no AI named" is still a name: missing names get their own key, not the label's text
    // the random generator is one row whether or not its record names it
    const dice = isDice(r);
    const key = (house ? "h:" : "a:") + (dice ? "dice" : r.ai ? "=" + r.ai : "none");
    const a = ais.get(key) || { ai: name, unnamed: !r.ai && !dice, loops: 0, flagged: 0, held: 0, house, by: new Set(), best: null };
    a.loops++;
    if (!house) a.by.add(r.who);
    if (r.verdict === "held" || r.verdict === "held1") a.held++;
    if (r.verdict === "look" || r.verdict === "see") { a.flagged++; a.best = a.best || r; }
    ais.set(key, a);
  }
  // ranked by hit rate (flagged ÷ loops), then by how many hits, so one lucky loop and fifty steady ones both show
  const rate = (a) => (a.loops ? a.flagged / a.loops : 0);
  const aiTop = [...ais.values()].sort((a, b) => rate(b) - rate(a) || b.flagged - a.flagged || b.loops - a.loops || a.ai.localeCompare(b.ai) || b.house - a.house)
    .map((a) => ({ ai: a.ai, unnamed: a.unnamed, loops: a.loops, flagged: a.flagged, held: a.held, rate: rate(a), house: a.house, named: a.by.size, best: a.best ? { n: a.best.n, src: a.best.src, verdict: a.best.verdict } : null }));
  // AI against human: loops a model wrote (named, or the house's models) against loops nobody said an AI wrote.
  // The house's dice are neither, so they sit out.
  const side = (pick) => {
    const rs = attacks.filter(pick);
    const flagged = rs.filter((r) => r.verdict === "look" || r.verdict === "see").length;
    return { loops: rs.length, flagged, rate: rs.length ? flagged / rs.length : 0 };
  };
  const byAi = (r) => !isDice(r) && (Boolean(r.ai) || isHouse(r));
  // and the AI side split by how the loop was found: bare hands (only reading and reasoning) or with tools (ran code).
  // An unknown "hands" (an old ledger line, a typo) counts as not said, never as either side.
  const vs = {
    ai: side(byAi), human: side((r) => !r.ai && !isHouse(r)),
    bare: side((r) => byAi(r) && r.hands === "bare"), tools: side((r) => byAi(r) && r.hands === "tools"),
    unsaid: side((r) => byAi(r) && r.hands !== "bare" && r.hands !== "tools"),
  };
  const top = [...people.values()].sort((a, b) => b.looks - a.looks || b.attacks - a.attacks || a.who.localeCompare(b.who));
  return {
    attacks: attacks.length,
    attackers: people.size,
    house: attacks.filter(isHouse).length,
    dice: attacks.filter(isDice).length,
    looks: attacks.filter((r) => r.verdict === "look" || r.verdict === "see").length,
    breakers: sign.count || 0,
    days: sign.days === undefined ? null : sign.days,
    top,
    ais: aiTop,
    vs,
  };
}

// how the board knows which AI wrote a loop
function known(a) {
  if (a.house) return a.ai === DICE ? "✓ random, no AI" : "✓ run by the house";
  if (a.unnamed) return "nobody named an AI";
  return `named by ${a.named} attacker${a.named === 1 ? "" : "s"}`;
}

const MARK = { held: ["held", C.mint], held1: ["held", C.mint], look: ["LOOK", C.mag], see: ["SEES MORE", C.mag], noclaim: ["no claim", C.dim], unchecked: ["unchecked", C.dim] };
const firstLine = (src) => src.split("\n").filter((l) => /forever:/.test(l))[0] || src.split("\n")[0] || "";
const who = (w) => (w === HOUSE ? "the house" : "@" + w);

// The smallest text either board may use, in its own units. README shows the wide board 800 px wide (half its
// 1600) and the phone board about 358 px wide (0.45 of its 800), and no word may end up under 12 px on screen
// (CH 12-11: "no one should have to squint"). tests/siege.js checks every <text> against this.
const MIN_TEXT = { wide: 24, phone: 27 };
const SHOWN = { wide: 800 / 1600, phone: 358 / 800 };

function board(s, attacks, wide) {
  const W = wide ? 1600 : 800;
  const min = wide ? MIN_TEXT.wide : MIN_TEXT.phone;
  const text = (x, y, str, size, fill, extra) => baseText(x, y, str, Math.max(size, min), fill, extra);
  const feed = attacks.slice(-6).reverse();
  const parts = [];
  let y;
  if (wide) {
    parts.push(sun(1320, 215, 120, s.days, undefined, min));
    parts.push(text(80, 120, "CAN YOUR AI BREAK", 64, C.mint, 'font-weight="bold"'));
    parts.push(text(80, 196, "PAST FOREVER?", 64, C.mint, 'font-weight="bold"'));
    parts.push(text(80, 250, "Throw it one loop, from your AI or from you. A robot runs it,", 22, C.white));
    parts.push(text(80, 282, "then checks it a second way in Python. Disagree? You may have broken it.", 22, C.white));
    parts.push(`<rect x="80" y="310" width="560" height="58" rx="8" fill="none" stroke="${C.mag}" stroke-width="3"/>`);
    parts.push(text(360, 348, "> SEND YOUR AI IN (opens an issue)", 22, C.mag, 'text-anchor="middle" font-weight="bold"'));
    y = 480;
  } else {
    parts.push(text(40, 80, "CAN YOUR AI BREAK", 46, C.mint, 'font-weight="bold"'));
    parts.push(text(40, 136, "PAST FOREVER?", 46, C.mint, 'font-weight="bold"'));
    parts.push(sun(400, 330, 120, s.days, undefined, min));
    parts.push(`<rect x="40" y="510" width="720" height="60" rx="10" fill="none" stroke="${C.mag}" stroke-width="3"/>`);
    parts.push(text(400, 549, "> SEND YOUR AI IN", 24, C.mag, 'text-anchor="middle" font-weight="bold"'));
    y = 650;
  }
  // every count says what it counts, so "0 people" next to the Hall of Fame's breakers can't read as a made-up number
  const stats = [
    [num(s.attacks), "loops thrown here", `${num(s.house)} by the house`],
    [num(s.attackers), s.attackers === 1 ? "person attacked here" : "people attacked here", wide ? "not counting the house" : "besides the house"],
    [num(s.looks), "flagged for a look", "the checkers disagree"],
    [num(s.breakers), "breaks on record", wide ? "Hall of Fame, all time" : "in the Hall of Fame"],
  ];
  stats.forEach(([n, l, sub], i) => {
    const x = wide ? 80 + i * 370 : 40 + (i % 2) * 390, yy = wide ? y : y + Math.floor(i / 2) * 150;
    parts.push(text(x, yy, n, wide ? 50 : 44, C.cyan, 'font-weight="bold"'));
    parts.push(text(x, yy + 38, l, 20, C.white));
    parts.push(text(x, yy + 72, sub, 17, C.dim));
  });
  y += wide ? 130 : 300;
  // AI vs human, by hit rate
  const pct = (r) => (r * 100).toFixed(r && r < 0.1 ? 1 : 0) + "%";
  const L0 = wide ? 80 : 40;
  parts.push(`<line x1="${L0}" y1="${y}" x2="${W - L0}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 40;
  if (wide) parts.push(text(L0, y, "AI VS HUMAN (hit rate: loops flagged ÷ loops thrown)", 22, C.mint, 'font-weight="bold"'));
  else {
    parts.push(text(L0, y, "AI VS HUMAN", 22, C.mint, 'font-weight="bold"'));
    parts.push(text(L0, y + 36, "hit rate: loops flagged ÷ loops thrown", 19, C.dim));
    y += 36;
  }
  y += 50;
  const barW = wide ? 640 : 470;
  const rows = [["AI, bare hands", s.vs.bare, C.cyan], ["AI, with tools", s.vs.tools, C.cyan], ["AI, didn't say", s.vs.unsaid, C.dim], ["by hand", s.vs.human, C.white]];
  rows.forEach(([label, v, col]) => {
    parts.push(text(L0, y, label, 22, col, 'font-weight="bold"'));
    const bx = L0 + (wide ? 240 : 250);
    parts.push(`<rect x="${bx}" y="${y - 18}" width="${barW}" height="20" fill="none" stroke="${C.line}" stroke-width="2"/>`);
    if (v.flagged) parts.push(`<rect x="${bx}" y="${y - 18}" width="${Math.max(4, Math.round(barW * v.rate))}" height="20" fill="${C.mag}"/>`);
    const t = v.loops ? `${pct(v.rate)}  (${num(v.flagged)} of ${num(v.loops)})` : "no loops yet";
    if (wide) parts.push(text(bx + barW + 30, y, t, 22, v.flagged ? C.mag : C.dim));
    else parts.push(text(L0, y + 36, t, 19, v.flagged ? C.mag : C.dim));
    y += wide ? 50 : 84;
  });
  // the key sits right under the bars it explains
  const key = wide ? ["Bare hands: the AI only read and reasoned. With tools: it ran code to find the loop.",
    "Both are the attacker's word."] : ["Bare hands: only read and reasoned.", "Tools: ran code."];
  key.forEach((k, i) => parts.push(text(L0, y - 6 + i * 34, k, 18, C.dim)));
  y += 64;
  const L = wide ? 80 : 40;
  parts.push(`<line x1="${L}" y1="${y}" x2="${W - L}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 40;
  parts.push(text(L, y, "WHICH AIs CAN BREAK IT", 22, C.mint, 'font-weight="bold"'));
  y += 40;
  const ais = s.ais.slice(0, 6);
  if (wide) {
    ["AI", "how we know", "hit rate", "loops", "flagged", "best hit"].forEach((h, i) => parts.push(text([80, 480, 830, 960, 1060, 1180][i], y, h.toUpperCase(), 16, C.dim, 'font-weight="bold"')));
    y += 46;
  }
  if (!ais.length) { parts.push(text(L, y, "No loops yet. Send yours.", 22, C.dim)); y += 44; }
  ais.forEach((a, i) => {
    const best = a.best ? cut(firstLine(a.best.src).replace(/^forever:\s*/, ""), 14) + " → " + (MARK[a.best.verdict] || ["?"])[0].toLowerCase()
      : a.held === a.loops ? "everything held" : "nothing flagged";
    const hot = a.flagged ? C.mag : C.mint;
    if (wide) {
      parts.push(text(80, y, String(i + 1), 22, C.dim));
      parts.push(text(115, y, cut(a.ai, 22), 24, C.cyan, 'font-weight="bold"'));
      parts.push(text(480, y, known(a), 18, a.house ? C.mint : C.dim));
      parts.push(text(830, y, pct(a.rate), 24, a.flagged ? C.mag : C.white));
      parts.push(text(960, y, num(a.loops), 24, C.white));
      parts.push(text(1060, y, num(a.flagged), 24, a.flagged ? C.mag : C.white));
      parts.push(text(1180, y, best, 17, hot));
      y += 50;
    } else {
      parts.push(text(40, y, `${i + 1}. ${cut(a.ai, 22)}`, 22, C.cyan, 'font-weight="bold"'));
      parts.push(text(40, y + 36, `${pct(a.rate)} · ${a.flagged} of ${num(a.loops)} flagged`, 19, a.flagged ? C.mag : C.dim));
      parts.push(text(40, y + 72, cut(known(a) + " · " + best, 44), 18, C.dim));
      y += 118;
    }
  });
  y += 10;
  parts.push(`<line x1="${L}" y1="${y}" x2="${W - L}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 40;
  parts.push(text(L, y, `LIVE FEED (last ${feed.length} of ${num(s.attacks)})`, 22, C.mint, 'font-weight="bold"'));
  y += 44;
  if (!feed.length) { parts.push(text(L, y, "No attacks yet. Be the first.", 22, C.dim)); y += 44; }
  for (const r of feed) {
    const [mark, col] = MARK[r.verdict] || ["?", C.dim];
    if (wide) {
      parts.push(text(80, y, "#" + r.n, 22, C.dim));
      parts.push(text(190, y, cut(r.ai && r.ai !== DICE ? r.ai : who(r.who), 16), 22, C.cyan));
      parts.push(text(430, y, cut(firstLine(r.src).replace(/^forever:\s*/, ""), 26), 22, C.white));
      parts.push(text(830, y, cut(r.engine, 38), 22, C.dim));
      parts.push(text(1520, y, mark, 22, col, 'text-anchor="end" font-weight="bold"'));
      y += 44;
    } else {
      parts.push(text(40, y, cut(r.ai && r.ai !== DICE ? r.ai : who(r.who), 22), 22, C.cyan));
      parts.push(text(760, y, mark, 22, col, 'text-anchor="end" font-weight="bold"'));
      parts.push(text(40, y + 36, cut(firstLine(r.src).replace(/^forever:\s*/, "") + " → " + r.engine, 44), 19, C.dim));
      y += 84;
    }
  }
  y += 10;
  parts.push(`<line x1="${L}" y1="${y}" x2="${W - L}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 40;
  parts.push(text(L, y, "TOP PEOPLE", 22, C.mint, 'font-weight="bold"'));
  y += 42;
  const top = s.top.slice(0, wide ? 3 : 5);
  if (!top.length) { parts.push(text(L, y, "Nobody yet.", 22, C.dim)); y += 42; }
  top.forEach((p, i) => {
    const t = `${i + 1}. ${cut("@" + p.who, 18)}`, sub = `${p.attacks} attack${p.attacks === 1 ? "" : "s"}${p.looks ? `, ${p.looks} flagged` : ""}`;
    if (wide) { parts.push(text(80 + i * 480, y, t, 22, C.cyan)); parts.push(text(80 + i * 480, y + 34, sub, 19, C.dim)); }
    else { parts.push(text(40, y, t, 22, C.cyan)); parts.push(text(80, y + 34, sub, 19, C.dim)); y += 80; }  // totals on their own line
  });
  y += wide ? 90 : 20;
  const foot = wide ? ["✓ run by the house: we ran that model ourselves. Named by an attacker: their word, not checked.",
    `Every night the house throws random loops too (${num(s.dice)} so far),`, "and a person confirms every break. No AI decides a verdict."]
    : ["No AI decides a verdict.", `The house attacks nightly: ${num(s.house)} loops`, "so far."];
  if (!wide) foot.splice(1, 2, `The house attacks nightly: ${num(s.house)} so far.`);
  foot.forEach((f, i) => parts.push(text(L, y + i * 34, f, 19, C.dim)));
  const H = y + foot.length * 34 + 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">` +
    `<rect width="${W}" height="${H}" fill="${C.bg}"/>${grid(W, H, 40)}${parts.join("")}</svg>\n`;
}

function card(p, rank) {
  const W = 900, H = 240;
  const tally = `${p.attacks} attack${p.attacks === 1 ? "" : "s"}` + (rank ? ` · #${rank} on the board` : "");
  const status = p.looks ? `${p.looks} flagged for a look` : "status: it held (for now)";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">` +
    `<rect width="${W}" height="${H}" fill="${C.bg}"/>${grid(W, H, 30)}<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="${C.mint}" stroke-width="2"/>` +
    text(30, 60, "I LAID SIEGE TO PAST FOREVER", 30, C.mint, 'font-weight="bold"') +
    text(30, 108, `@${cut(p.who, 30)}   ${tally}`, 22, C.white) +
    text(30, 146, status, 22, p.looks ? C.mag : C.cyan) +
    text(30, 205, "your turn → github.com/connabyss/past-forever", 20, C.mag) + "</svg>\n";
}

function paint(dir, sign) {
  const attacks = readAttacks(dir);
  const s = summarize(attacks, sign);
  fs.writeFileSync(path.join(dir, "board.svg"), board(s, attacks, true));
  fs.writeFileSync(path.join(dir, "board-phone.svg"), board(s, attacks, false));
  fs.mkdirSync(path.join(dir, "cards"), { recursive: true });
  s.top.forEach((p, i) => fs.writeFileSync(path.join(dir, "cards", p.who + ".svg"), card(p, i + 1)));
  const { top, ais, ...rest } = s;
  fs.writeFileSync(path.join(dir, "stats.json"), JSON.stringify({ ...rest, top: top.slice(0, 10), ais: ais.slice(0, 10).map(({ best, ...a }) => a) }) + "\n");
  return s;
}

module.exports = { MIN_TEXT, SHOWN, summarize, board, card, paint, esc, cut, num, text, grid, sun, C, FONT };
if (require.main === module) {
  const dir = process.argv[2];
  let sign = {};
  try { sign = JSON.parse(fs.readFileSync(process.argv[3], "utf8")); } catch (_) { /* no sign yet: no count */ }
  const s = paint(dir, sign);
  console.log(`board: ${s.attacks} attacks, ${s.attackers} attackers, ${s.looks} flagged, unbroken ${s.days} days`);
}
