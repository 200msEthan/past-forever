#!/usr/bin/env node
'use strict';
const F = require('./forever.js'), fs = require('fs');
const args = process.argv.slice(2), why = args.includes('--why'), json = args.includes('--json');
// Installed from npm (npx past-forever, or a past-forever command), there is no cli.js to type: name the real command.
// npm's shims keep the command name in argv[1] on Mac/Linux; on Windows the .cmd shim runs node_modules/past-forever/cli.js.
// A clone has a .git folder and npm never ships one, so a clone keeps node cli.js wherever it sits.
const path = require('path'), here = __dirname.split(/[\\/]/);
const npmCopy = !fs.existsSync(path.join(__dirname, '.git')) && (path.basename(process.argv[1] || '') !== 'cli.js' ||
  (here[here.length - 1] === 'past-forever' && here[here.length - 2] === 'node_modules'));
const cmd = npmCopy ? 'past-forever' : 'node cli.js', prog = 'program.forever';
const usage = 'use: ' + cmd + ' ' + prog + ' [--why] [--json] [--wav song.wav] [--set name=7 ...]\n     ' + cmd + ' - [--why] [--json]   (reads the program from stdin)\n     --json prints one JSON object: {"lines": [{"text", "why", "sing"?}], "error"}\n     --set fans=41 gives the program\'s  input fans  its number (a whole number, yes or no)';
if (args.includes('--help') || args.includes('-h')) { console.log(usage); process.exit(0); }
const wi = args.indexOf('--wav'), wavOut = wi >= 0 ? args[wi + 1] : null;
// --set name=value, as many as the program has inputs; the values right after --set are not flags or the file
const setAt = new Set(), inputs = Object.create(null);   // no prototype, so a name like __proto__ is just a name
for (let i = 0; i < args.length; i++) if (args[i] === '--set') {
  const kv = args[i + 1] || '', m = /^([A-Za-z_][A-Za-z_0-9]*)=(.*)$/.exec(kv);
  if (!m) { console.error('--set needs name=value, like  --set fans=41'); process.exit(1); }
  if (Object.prototype.hasOwnProperty.call(inputs, m[1])) { console.error('--set ' + m[1] + ' is given twice'); process.exit(1); }
  inputs[m[1]] = m[2]; setAt.add(i + 1);
}
// #35: a mistyped flag stops with one plain line instead of being ignored
const unknown = args.find((a, i) => a.startsWith('-') && a !== '-' && a !== '--why' && a !== '--json' && a !== '--wav' && a !== '--set' && !setAt.has(i) && !(wi >= 0 && i === wi + 1));
if (unknown) { console.error("I don't know the flag " + unknown + '. Try --why, --json, --set name=7 or --wav song.wav'); process.exit(1); }
const file = args.find((a, i) => (a === '-' || !a.startsWith('-')) && !setAt.has(i) && !(wi >= 0 && i === wi + 1));
if (!file || (wi >= 0 && !wavOut)) { console.log(usage); process.exit(1); }
// #48: --json is for programs that read the answer; a .wav file is for people, so the two don't mix
if (json && wi >= 0) { console.error('--json and --wav do not go together: run them one at a time'); process.exit(1); }
// #30: a mistyped path gets one plain line, not a Node stack trace
let src;
try {
  // #35: "-" reads the program from a pipe, like  printf 'show 1 / 7' | node cli.js -
  if (file === '-') src = fs.readFileSync(0, 'utf8');
  else if (fs.statSync(file).isDirectory()) {
    console.error(file + ' is a folder: name one program, like examples/graham.txt');
    process.exit(1);
  } else src = fs.readFileSync(file, 'utf8');
} catch (err) {
  if (err.code === 'ENOENT') {
    console.error("can't open " + file + ': no such file');
    process.exit(1);
  }
  throw err;
}
const result = F.run(src, { why, inputs });
if (json) {
  // #48: one JSON object on stdout. env holds engine objects, so it stays out; a sing line keeps its digits.
  const lines = result.lines.map((l) => {
    const o = { text: l.text, why: l.why || null };
    if (l.sing) o.sing = { digits: l.sing.digits };
    return o;
  });
  console.log(JSON.stringify({ lines, error: result.error }, null, 2));
  if (result.error) process.exitCode = 1;
  return;
}
for (const line of result.lines) {
  console.log(line.text + (why && line.why ? '\n    why: ' + line.why : ''));
}
if (result.error) {
  console.error('stopped: ' + result.error);
  process.exitCode = 1;
}
if (wavOut && !result.error) {   // a program that stopped with an error writes no song file
  const sung = F.run(src, { inputs }).lines.filter((l) => l.sing);
  if (!sung.length) { console.log('no sing line to save: add a line like  sing x'); process.exit(1); }
  fs.writeFileSync(wavOut, F.wav(sung.map((l) => l.sing.digits).join('')));
  console.log('saved ' + wavOut + ' (' + sung.reduce((n, l) => n + l.sing.digits.length, 0) + ' notes)');
}
