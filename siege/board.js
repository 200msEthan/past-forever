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

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const num = (n) => n.toLocaleString("en-US");
const text = (x, y, s, size, fill, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;

function grid(w, h, step) {
  let g = "";
  for (let x = 0; x <= w; x += step) g += `<line x1="${x}" y1="0" x2="${x}" y2="${h}"/>`;
  for (let y = 0; y <= h; y += step) g += `<line x1="0" y1="${y}" x2="${w}" y2="${y}"/>`;
  return `<g stroke="${C.grid}" stroke-width="1">${g}</g>`;
}

// The black sun: a dark disc with a ring of rays. One ray in five is magenta; the count sits in the middle.
function sun(cx, cy, r, days) {
  let rays = "";
  for (let k = 0; k < 60; k++) {
    const t = (k / 60) * 2 * Math.PI, len = 14 + (k % 3) * 9;
    const x1 = cx + Math.cos(t) * (r + 8), y1 = cy + Math.sin(t) * (r + 8);
    const x2 = cx + Math.cos(t) * (r + 8 + len), y2 = cy + Math.sin(t) * (r + 8 + len);
    rays += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${k % 5 ? C.mint : C.mag}" stroke-width="2"/>`;
  }
  let halo = "";
  for (let i = 1; i <= 6; i++) halo += `<circle cx="${cx}" cy="${cy}" r="${r + 40 + i * 14}" fill="none" stroke="${C.mint}" stroke-opacity="${(0.12 - i * 0.017).toFixed(3)}"/>`;
  const big = days === null ? "never" : `${days} day${days === 1 ? "" : "s"}`;
  return halo + rays + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#000" stroke="${C.mint}" stroke-width="3"/>` +
    text(cx, cy - 14, days === null ? "BROKEN" : "UNBROKEN", 22, C.mint, 'text-anchor="middle" font-weight="bold"') +
    text(cx, cy + 26, big, 34, C.white, 'text-anchor="middle" font-weight="bold"');
}

function summarize(attacks, sign) {
  const people = new Map();
  for (const r of attacks) {
    if (r.who === HOUSE) continue;
    const p = people.get(r.who) || { who: r.who, attacks: 0, looks: 0, held: 0 };
    p.attacks++;
    if (r.verdict === "look" || r.verdict === "see") p.looks++;
    if (r.verdict === "held" || r.verdict === "held1") p.held++;
    people.set(r.who, p);
  }
  const top = [...people.values()].sort((a, b) => b.looks - a.looks || b.attacks - a.attacks || a.who.localeCompare(b.who));
  return {
    attacks: attacks.length,
    attackers: people.size,
    house: attacks.filter((r) => r.who === HOUSE).length,
    looks: attacks.filter((r) => r.verdict === "look" || r.verdict === "see").length,
    breakers: sign.count || 0,
    days: sign.days === undefined ? null : sign.days,
    top,
  };
}

const MARK = { held: ["held", C.mint], held1: ["held", C.mint], look: ["LOOK", C.mag], see: ["SEES MORE", C.mag], noclaim: ["no claim", C.dim], unchecked: ["unchecked", C.dim] };
const firstLine = (src) => src.split("\n").filter((l) => /forever:/.test(l))[0] || src.split("\n")[0] || "";
const who = (w) => (w === HOUSE ? "the house" : "@" + w);

function board(s, attacks, wide) {
  const W = wide ? 1600 : 800;
  const feed = attacks.slice(-6).reverse();
  const parts = [];
  let y;
  if (wide) {
    parts.push(sun(1290, 215, 120, s.days));
    parts.push(text(80, 125, "THE SIEGE", 64, C.mint, 'font-weight="bold"'));
    parts.push(text(80, 180, 'Past Forever says "proved". Prove it wrong.', 30, C.white));
    parts.push(text(80, 225, "Open an issue with one loop. A robot runs it, then checks it", 23, C.dim));
    parts.push(text(80, 257, "a second way in plain Python. If they disagree, you may have broken it.", 23, C.dim));
    parts.push(`<rect x="80" y="292" width="560" height="60" rx="10" fill="none" stroke="${C.mag}" stroke-width="3"/>`);
    parts.push(text(360, 331, "> ATTACK IT (opens an issue)", 24, C.mag, 'text-anchor="middle" font-weight="bold"'));
    y = 470;
  } else {
    parts.push(text(40, 90, "THE SIEGE", 56, C.mint, 'font-weight="bold"'));
    parts.push(text(40, 135, 'It says "proved". Prove it wrong.', 24, C.white));
    parts.push(sun(400, 330, 120, s.days));
    parts.push(`<rect x="40" y="510" width="720" height="60" rx="10" fill="none" stroke="${C.mag}" stroke-width="3"/>`);
    parts.push(text(400, 549, "> ATTACK IT (opens an issue)", 24, C.mag, 'text-anchor="middle" font-weight="bold"'));
    y = 650;
  }
  const stats = [[num(s.attacks), "attacks"], [num(s.attackers), "attackers"], [num(s.looks), "flagged for a look"], [num(s.breakers), "breakers ever"]];
  stats.forEach(([n, l], i) => {
    const x = wide ? 80 + i * 330 : 40 + (i % 2) * 380, yy = wide ? y : y + Math.floor(i / 2) * 100;
    parts.push(text(x, yy, n, wide ? 50 : 44, C.cyan, 'font-weight="bold"'));
    parts.push(text(x, yy + 34, l, 20, C.dim));
  });
  y += wide ? 90 : 210;
  parts.push(`<line x1="${wide ? 80 : 40}" y1="${y}" x2="${W - (wide ? 80 : 40)}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 40;
  const L = wide ? 80 : 40;
  parts.push(text(L, y, `LIVE FEED (last ${feed.length} of ${num(s.attacks)})`, 22, C.mint, 'font-weight="bold"'));
  y += 44;
  if (!feed.length) { parts.push(text(L, y, "No attacks yet. Be the first.", 22, C.dim)); y += 44; }
  for (const r of feed) {
    const [mark, col] = MARK[r.verdict] || ["?", C.dim];
    if (wide) {
      parts.push(text(80, y, "#" + r.n, 22, C.dim));
      parts.push(text(190, y, cut(who(r.who), 16), 22, C.cyan));
      parts.push(text(430, y, cut(firstLine(r.src).replace(/^forever:\s*/, ""), 26), 22, C.white));
      parts.push(text(830, y, cut(r.engine, 38), 22, C.dim));
      parts.push(text(1520, y, mark, 22, col, 'text-anchor="end" font-weight="bold"'));
      y += 44;
    } else {
      parts.push(text(40, y, cut(who(r.who), 22), 22, C.cyan));
      parts.push(text(760, y, mark, 22, col, 'text-anchor="end" font-weight="bold"'));
      parts.push(text(40, y + 30, cut(firstLine(r.src).replace(/^forever:\s*/, "") + "  →  " + r.engine, 52), 19, C.dim));
      y += 74;
    }
  }
  y += 10;
  parts.push(`<line x1="${L}" y1="${y}" x2="${W - L}" y2="${y}" stroke="${C.line}" stroke-width="2"/>`);
  y += 40;
  parts.push(text(L, y, "TOP ATTACKERS", 22, C.mint, 'font-weight="bold"'));
  y += 42;
  const top = s.top.slice(0, wide ? 3 : 5);
  if (!top.length) { parts.push(text(L, y, "Nobody yet.", 22, C.dim)); y += 42; }
  top.forEach((p, i) => {
    const t = `${i + 1}. ${cut("@" + p.who, 18)}`, sub = `${p.attacks} attack${p.attacks === 1 ? "" : "s"}${p.looks ? `, ${p.looks} flagged` : ""}`;
    if (wide) { parts.push(text(80 + i * 480, y, t, 22, C.cyan)); parts.push(text(80 + i * 480, y + 30, sub, 19, C.dim)); }
    else { parts.push(text(40, y, t, 22, C.cyan)); parts.push(text(760, y, sub, 19, C.dim, 'text-anchor="end"')); y += 40; }
  });
  y += wide ? 90 : 20;
  parts.push(text(L, y, wide ? "Runs on GitHub Actions. No AI decides a verdict. A person confirms every break." : "No AI decides a verdict.", 19, C.dim));
  parts.push(text(L, y + 30, wide ? `The house also attacks it every night: ${num(s.house)} random loops so far.` : `The house attacks it nightly: ${num(s.house)} so far.`, 19, C.dim));
  const H = y + 70;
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
  const { top, ...rest } = s;
  fs.writeFileSync(path.join(dir, "stats.json"), JSON.stringify({ ...rest, top: top.slice(0, 10) }) + "\n");
  return s;
}

module.exports = { summarize, board, card, paint, esc };
if (require.main === module) {
  const dir = process.argv[2];
  let sign = {};
  try { sign = JSON.parse(fs.readFileSync(process.argv[3], "utf8")); } catch (_) { /* no sign yet: no count */ }
  const s = paint(dir, sign);
  console.log(`board: ${s.attacks} attacks, ${s.attackers} attackers, ${s.looks} flagged, unbroken ${s.days} days`);
}
