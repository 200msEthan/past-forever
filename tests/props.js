// Property fuzzer (fast-check): random inputs, checked against plain BigInt arithmetic, with shrinking, so a
// failure prints the smallest program that breaks it. A second fuzzer next to tests/fuzz.js, which hunts crashes.
//   1. run() never throws anything but a LangError, on any text at all (unicode included)
//   2. the same, on soup made from real program words, where the parser gets further
//   3. a finite sum or product prints exactly what BigInt says
//   4. a power prints exactly what BigInt says
// Usage: npm ci, then node tests/props.js [runs] [seed]   (a failure prints the counterexample and exits 1)
const fc = require('fast-check');
const F = require('../forever.js');
const RUNS = Number(process.argv[2] || 300);
const seed = Number(process.argv[3] || Date.now() % 2147483647);
console.log('props seed ' + seed + ' (rerun: node tests/props.js ' + RUNS + ' ' + seed + ')');
const opts = { numRuns: RUNS, seed };
const LIMIT_MS = 200;

const neverThrows = (src) => {
  try {
    const r = F.run(src, { huntMs: LIMIT_MS });
    return !!r && (!!r.error || Array.isArray(r.lines));
  } catch (e) {
    if (e instanceof F.LangError) return true;
    throw e;
  }
};
const shown = (src) => {
  const r = F.run(src, { huntMs: LIMIT_MS });
  if (r.error) throw new Error('refused: ' + r.error);
  return r.lines.map((l) => l.text).join('\n');
};
const WORDS = ['x', 'y', 'forever:', 'show', 'digits', 'of', '=', '+', '−', '-', '×', '*', '/', '^', '(', ')', '0', '1', '7',
  '13', '999999999999', 'if', 'else', 'sing', 'why', 'is', 'even', '\n', '"'];
const big = fc.bigInt({ min: 0n, max: 10n ** 30n });

const checks = [
  ['any text never throws', fc.property(fc.string({ unit: 'binary', maxLength: 200 }), neverThrows)],
  ['word soup never throws', fc.property(fc.array(fc.constantFrom(...WORDS), { maxLength: 40 }), (ws) => neverThrows(ws.join(' ')))],
  ['sum and product match BigInt', fc.property(big, big, big, (a, b, c) =>
    shown(`x = ${a} × ${b} + ${c}\nshow x`) === String(a * b + c))],
  ['power matches BigInt', fc.property(fc.bigInt({ min: 0n, max: 99n }), fc.bigInt({ min: 0n, max: 400n }), (b, e) =>
    shown(`x = ${b} ^ ${e}\nshow x`) === String(b ** e))],
];
let failed = 0;
for (const [name, prop] of checks) {
  const out = fc.check(prop, opts);
  if (out.failed) { failed++; console.log('FAIL ' + name + ':\n' + fc.defaultReportMessage(out)); } else console.log('ok   ' + name + ' (' + out.numRuns + ' runs)');
}
process.exit(failed ? 1 : 0);
