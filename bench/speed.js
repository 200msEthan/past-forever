// Speed keeper: how long the engine takes on every example program, in one Node process (no start-up time).
// Each program runs `reps` times per round, 3 rounds, rounds taken in turns with the other checkout if given;
// the median round counts. Every program must give the same answers as the first round, or the run fails.
//   node bench/speed.js                       time this checkout, print JSON
//   node bench/speed.js --base OTHER_CHECKOUT  also time OTHER_CHECKOUT's forever.js the same way, and fail if
//                                             this one is more than 10% slower (CI, on a pull request)
// The chart: connabyss.github.io/speed/ (data on this repo's `speed` branch, one point per merge to main).
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ROUNDS = 3, REPS = 3, ALARM = 1.10;

function load(dir) { return require(path.resolve(dir, 'forever.js')); }

function programs() {
  const dir = path.join(ROOT, 'examples');
  return fs.readdirSync(dir).filter((f) => /\.(txt|forever)$/.test(f)).sort()
    .map((f) => ({ name: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));
}

function answers(r) { return JSON.stringify((r.lines || []).map((l) => l.text)) + (r.error || ''); }

function round(F, progs, want) {
  const t = process.hrtime.bigint();
  for (const p of progs) {
    for (let i = 0; i < REPS; i++) {
      let got;
      try { got = answers(F.run(p.src, { inputs: {} })); } catch (e) { got = 'threw: ' + e.message; }
      if (want[p.name] === undefined) want[p.name] = got;
      else if (want[p.name] !== got) throw new Error(`${p.name} changed its answer between runs`);
    }
  }
  return Number(process.hrtime.bigint() - t) / 1e9;
}

function median(xs) { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; }

function compare(seconds, base, alarm = ALARM) {
  const ratio = base ? seconds / base : 1;
  return [ratio <= alarm, Math.round(ratio * 1000) / 1000];
}

function main(argv) {
  const at = argv.indexOf('--base');
  const engines = { forever: load(ROOT) };
  if (at >= 0) engines.forever_main = load(argv[at + 1]);
  const progs = programs();
  const times = {}, want = {};
  for (const k in engines) times[k] = [];
  for (let r = 0; r < ROUNDS; r++) for (const k in engines) times[k].push(round(engines[k], progs, k === 'forever' ? want : (want[k] = want[k] || {})));
  const seconds = {};
  for (const k in times) seconds[k] = Math.round(median(times[k]) * 1000) / 1000;
  const out = {
    job: `every example in examples/ (${progs.length} programs), ${REPS} times each, one Node process`,
    runs: ROUNDS, seconds, node: process.version,
    machine: `${process.platform} ${process.arch}, ${require('os').cpus().length} cores` + (process.env.GITHUB_ACTIONS ? ' (GitHub runner)' : ''),
    sha: process.env.GITHUB_SHA || '', at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
  };
  if (process.env.GITHUB_RUN_ID) out.run = `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
  console.log(JSON.stringify(out, null, 1));
  if (at >= 0) {
    const [ok, ratio] = compare(seconds.forever, seconds.forever_main);
    console.log(`Engine on this pull request: ${seconds.forever} s; on main: ${seconds.forever_main} s (x${ratio}).`);
    if (!ok) {
      console.log(`~ the engine got ${Math.round((ratio - 1) * 100)}% slower than main on the same machine (the alarm is at 10%). If it's noise, re-run the job; if it's real, say why in the pull request.`);
      return 1;
    }
  }
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { compare, median };
