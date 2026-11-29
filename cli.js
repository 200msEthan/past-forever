#!/usr/bin/env node
const F = require('./forever.js'), fs = require('fs');
const args = process.argv.slice(2), why = args.includes('--why');
const usage = 'use: node cli.js program.txt [--why] [--wav song.wav]\n     node cli.js - [--why]   (reads the program from stdin)';
if (args.includes('--help') || args.includes('-h')) { console.log(usage); process.exit(0); }
const wi = args.indexOf('--wav'), wavOut = wi >= 0 ? args[wi + 1] : null;
// #35: a mistyped flag stops with one plain line instead of being ignored
const unknown = args.find((a, i) => a.startsWith('-') && a !== '-' && a !== '--why' && a !== '--wav' && !(wi >= 0 && i === wi + 1));
if (unknown) { console.error("I don't know the flag " + unknown + '. Try --why or --wav song.wav'); process.exit(1); }
const file = args.find((a, i) => (a === '-' || !a.startsWith('-')) && !(wi >= 0 && i === wi + 1));
if (!file || (wi >= 0 && !wavOut)) { console.log(usage); process.exit(1); }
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
const result = F.run(src, { why });
for (const line of result.lines) {
  console.log(line.text + (why && line.why ? '\n    why: ' + line.why : ''));
}
if (result.error) {
  console.error('stopped: ' + result.error);
  process.exitCode = 1;
}
if (wavOut) {
  const sung = F.run(src).lines.filter((l) => l.sing);
  if (!sung.length) { console.log('no sing line to save: add a line like  sing x'); process.exit(1); }
  fs.writeFileSync(wavOut, F.wav(sung.map((l) => l.sing.digits).join('')));
  console.log('saved ' + wavOut + ' (' + sung.reduce((n, l) => n + l.sing.digits.length, 0) + ' notes)');
}
