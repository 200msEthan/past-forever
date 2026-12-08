// node tests/conformance.js   ->  ok: N conformance programs
// CONFORMANCE.md, run for real: every program in it goes through  node cli.js -  and must print exactly what the page
// says (the rules for reading a case are at the top of CONFORMANCE.md). The page is the test.
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(ROOT, 'CONFORMANCE.md'), 'utf8').replace(/\r\n/g, '\n');
const heads = [...page.matchAll(/^## (P\d+)\. .*$/gm)];
let bad = 0;
const fail = (id, msg) => { bad++; console.log('FAIL ' + id + ': ' + msg); };
if (heads.length < 30) fail('page', 'expected at least 30 cases, found ' + heads.length);
heads.forEach((h, i) => {
  const id = h[1], want = 'P' + String(i + 1).padStart(2, '0');
  if (id !== want) fail(id, 'cases are numbered P01, P02, ... in order (expected ' + want + ')');
  const body = page.slice(h.index + h[0].length, i + 1 < heads.length ? heads[i + 1].index : page.length);
  const blocks = {};
  for (const m of body.matchAll(/^```(pf|args|output|error)\n([\s\S]*?)^```$/gm)) {
    if (m[1] in blocks) fail(id, 'two ' + m[1] + ' blocks');
    blocks[m[1]] = m[2];
  }
  if (!('pf' in blocks)) return fail(id, 'no pf block');
  if (!('output' in blocks) && !('error' in blocks)) return fail(id, 'no output or error block');
  const args = blocks.args ? blocks.args.trim().split(/\s+/) : [];
  const bad = args.find((a, k) => a.startsWith('-') && !['--why', '--json', '--set'].includes(a) && args[k - 1] !== '--set');
  if (bad) return fail(id, 'args may only use --why, --json and --set (no file output), not ' + bad);
  const r = spawnSync(process.execPath, [path.join(ROOT, 'cli.js'), '-', ...args], { input: blocks.pf, encoding: 'utf8', timeout: 120000 });
  if (r.error) return fail(id, String(r.error));
  const out = r.stdout.replace(/\r\n/g, '\n'), err = r.stderr.replace(/\r\n/g, '\n');
  if (out !== (blocks.output || '')) fail(id, 'output\n   got : ' + JSON.stringify(out) + '\n   want: ' + JSON.stringify(blocks.output || ''));
  if (err !== (blocks.error || '')) fail(id, 'error\n   got : ' + JSON.stringify(err) + '\n   want: ' + JSON.stringify(blocks.error || ''));
  if (r.status !== (blocks.error ? 1 : 0)) fail(id, 'exit code ' + r.status + ', want ' + (blocks.error ? 1 : 0));
});
// the grammar names every keyword the engine knows, and every built-in function
const grammar = fs.readFileSync(path.join(ROOT, 'grammar.ebnf'), 'utf8').replace(/\r\n/g, '\n');
const src = fs.readFileSync(path.join(ROOT, 'forever.js'), 'utf8');
const rule = (name) => { const m = new RegExp('^' + name + '\\s*=([\\s\\S]*?) ;$', 'm').exec(grammar); return m ? new Set([...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1])) : null; };
const same = (a, b) => a && a.size === b.size && [...a].every((x) => b.has(x));
const keywords = new Set(/const KEYWORDS = new Set\(\[([^\]]*)\]\)/.exec(src)[1].match(/'([^']+)'/g).map((w) => w.slice(1, -1)));
if (!same(rule('keyword'), keywords)) fail('grammar', 'the keyword rule in grammar.ebnf must list exactly the KEYWORDS in forever.js: ' + [...keywords].join(' '));
const funcs = new Set([...(/const FUNCS = \{([\s\S]*?)\n\};/.exec(src)[1]).matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]));
if (!same(rule('function name'), funcs)) fail('grammar', 'the function name rule in grammar.ebnf must list exactly the FUNCS in forever.js: ' + [...funcs].join(' '));
console.log(bad ? bad + ' failed' : 'ok: ' + heads.length + ' conformance programs, and the grammar matches the engine');
process.exitCode = bad ? 1 : 0;
