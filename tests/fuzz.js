// Crash fuzzer: throws random programs at the engine for a set time. Past Forever may answer, refuse ("stopped: …")
// or say "can't see the end", but it must never throw, and never take far longer than its own time limit.
// Usage: node tests/fuzz.js [seconds] [seed]   (a failure prints the program and exits 1)
const F = require('../forever.js');
const SECONDS = Number(process.argv[2] || 60);
let seed = Number(process.argv[3] || Date.now() % 2147483647);
console.log('fuzz seed ' + seed + ' (rerun: node tests/fuzz.js ' + SECONDS + ' ' + seed + ')');
const rnd = (k) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; };
const pick = (xs) => xs[rnd(xs.length)];
const fs = require('fs'), path = require('path');
// real programs, cut into lines and words, so random programs look close to real ones
const dir = path.join(__dirname, '..', 'examples');
const lines = fs.readdirSync(dir).flatMap((f) => fs.readFileSync(path.join(dir, f), 'utf8').split('\n')).filter((l) => l.trim());
const words = lines.flatMap((l) => l.split(/\s+/)).filter(Boolean)
  .concat(['x', 'y', 'z', 'forever:', 'show', '=', '+', '−', '-', '×', '*', '/', '^', '(', ')', '0', '1', '2', '7', '10', '13',
    '999999999999', 'digits', 'of', 'is', 'even', 'odd', 'ends', 'in', 'and', 'or', 'not', 'if', 'else', 'sing', 'why', '\t', '"']);
const num = () => pick(['0', '1', '2', '3', '5', '7', '9', '10', '13', String(rnd(1000000)), '1' + '0'.repeat(rnd(40))]);
const expr = (d, leaves = ['x', 'y']) => d <= 0 || !rnd(3) ? pick(leaves.concat([num()])) : expr(d - 1, leaves) + ' ' + pick(['+', '−', '×', '/', '^']) + ' ' + (rnd(5) ? expr(d - 1, leaves) : '(' + expr(d - 1, leaves) + ')');
// most programs are well formed (start values, one forever line, shows); some get real lines or word soup mixed in
const wellFormed = () => {
  const out = ['x = ' + expr(1, [])];
  if (rnd(2)) out.push('y = ' + expr(1, []));
  const y = out.length > 1;
  const v = () => (y ? pick(['x', 'y']) : 'x');
  const e = (d) => expr(d).replace(/y/g, () => v());
  out.push('forever: x = ' + e(1 + rnd(3)) + (y ? '   y = ' + e(1 + rnd(2)) : ''));
  for (let i = 0; i < 1 + rnd(2); i++) out.push(pick(['show x', 'show ' + e(2), 'show ' + (1 + rnd(80)) + ' digits of x', 'show x × x = x', 'show ' + e(1) + ' = ' + e(1)]));
  return out;
};
const program = () => {
  const out = wellFormed();
  if (rnd(4) === 0) out.splice(rnd(out.length + 1), 0, pick(lines));
  if (rnd(6) === 0) out.splice(rnd(out.length + 1), 0, Array.from({ length: 1 + rnd(8) }, () => pick(words)).join(' '));
  if (rnd(10) === 0) { const s = out.join('\n'); const at = rnd(s.length + 1); return s.slice(0, at) + pick(words) + s.slice(at); }
  return out.join('\n');
};
const LIMIT_MS = 300, SLOW_MS = 20000;
const end = Date.now() + SECONDS * 1000;
let runs = 0, answered = 0;
while (Date.now() < end) {
  const src = program();
  const t0 = Date.now();
  try {
    const r = F.run(src, { huntMs: LIMIT_MS });
    if (!r || (!r.error && !Array.isArray(r.lines))) throw new Error('run() gave neither lines nor an error');
    if (!r.error && r.lines.length) answered++;
    F.text(src, { why: true, huntMs: LIMIT_MS });
  } catch (e) {
    if (!(e instanceof F.LangError)) { console.log('CRASH: ' + (e && e.stack || e) + '\n--- program ---\n' + src + '\n---'); process.exit(1); }
  }
  const ms = Date.now() - t0;
  if (ms > SLOW_MS) { console.log('TOO SLOW: ' + ms + ' ms with a ' + LIMIT_MS + ' ms limit\n--- program ---\n' + src + '\n---'); process.exit(1); }
  runs++;
}
console.log('ok: ' + runs + ' random programs (' + answered + ' got an answer, the rest a clean refusal), no crash, none too slow');
