// Past Forever's output-prediction set, in EsoLang-Bench's own format.
//
//   node bench/esolang-bench/build.js           writes past_forever_output_pred.json
//   node bench/esolang-bench/build.js --check   fails if the file is out of date or the engine prints something else
//
// EsoLang-Bench (arxiv.org/abs/2603.09678, github.com/Lossfunk/EsolangBench) ships an output-prediction set:
// show a model a program, ask what it prints, compare strings. This file writes the same shape for Past Forever.
// Every expected_output comes from the engine itself, so the file can never drift from what Past Forever prints.
'use strict';
const fs = require('fs');
const path = require('path');
const F = require('../../forever.js');

const OUT = path.join(__dirname, 'past_forever_output_pred.json');
const ASK = 'Given the following Past Forever program, predict exactly what it prints to stdout, line by line. ';

// [id, difficulty, title, what the problem is about, code, explanation]
const P = [
  ['OP-PF01', 'easy', 'Doubling Three Times', 'A plain finite loop.',
    'x = 7\nrepeat 3: x = x × 2\nshow x',
    '7 doubled three times is 56. A finite repeat behaves like any other language.'],
  ['OP-PF02', 'easy', 'One Third', 'Division with no decimal point.',
    'show 1 / 3',
    'Numbers grow to the left. 1/3 is the 10-adic number ending …666666666667, because …666667 × 3 = 1. The engine shows 12 digits and names the fraction.'],
  ['OP-PF03', 'easy', 'Minus One', 'How a negative number is written.',
    'show -1',
    'In the 10-adic numbers, -1 is all 9s: …999999 + 1 carries forever and leaves 0.'],
  ['OP-PF04', 'easy', 'Remainder and Digit Sum', 'Two built-in functions.',
    'x = 12\ny = x mod 5\nshow y × 10 + digitsum(x)',
    '12 mod 5 is 2, digitsum(12) is 3, so 2 × 10 + 3 = 23.'],
  ['OP-PF05', 'easy', 'A Seventh Times Seven', 'Exact fraction arithmetic.',
    'show 1 / 7 × 7',
    'Fractions are exact, so 1/7 × 7 is exactly 1.'],
  ['OP-PF06', 'medium', 'Nines Forever', 'A loop that runs forever, then the program carries on.',
    'x = 0\nforever: x = x × 10 + 9\nshow x\nshow x + 1',
    'After forever, x is all 9s (one more 9 locks in every step), which is -1. Adding 1 gives 0.'],
  ['OP-PF07', 'medium', 'Times Ten Forever', 'A loop whose digits all freeze at 0.',
    'x = 1\nforever: x = x × 10\nshow x',
    'Each step pushes one more 0 onto the end. Every digit freezes at 0, so the limit is 0.'],
  ['OP-PF08', 'medium', 'Counting Forever', 'A loop that never settles.',
    'x = 0\nforever: x = x + 1\nshow x',
    'The last digit keeps going round 0 to 9, so no digit ever freezes.'],
  ['OP-PF09', 'medium', 'A Flag Raised Once', 'A yes/no set inside a forever loop.',
    'n = 0\nflag = no\nforever:\n    n = n + 1\n    if n = 50: flag = yes\nshow flag',
    'n never settles, but flag turns yes at step 50 and nothing can turn it back, so the engine reports when.'],
  ['OP-PF10', 'medium', 'Threes Times Three', 'Arithmetic on a number with endless digits.',
    'x = 0\nforever: x = 10 × x + 3\nshow x × 3 + 1',
    'x is …3333, which is -1/3. Times 3 is -1, plus 1 is 0.'],
  ['OP-PF11', 'hard', 'Squaring Five Forever', 'A loop that settles on a number that is its own square.',
    'x = 5\nforever: x = x × x\nshow x',
    '5, 25, 625, 390625 … each square fixes more trailing digits. The limit is the 10-adic number with x × x = x that ends in 5.'],
  ['OP-PF12', 'hard', 'Squaring Six Forever', 'The same loop from a different start.',
    'x = 6\nforever: x = x × x\nshow x\nshow x × x = x',
    '6, 36, 1296 … the last 2 digits go round 36, 96, 16, 56 forever, so x never settles. A test that leans on a value that never settles gets no answer.'],
  ['OP-PF13', 'hard', 'A Tower of Threes', 'A power tower, 3 ^ 3 ^ 3 ^ …',
    'x = 3\nforever: x = 3 ^ x\nshow 6 digits of x',
    'The last digits of a tall enough tower of 3s stop changing. These are also the last digits of Graham\'s number.'],
  ['OP-PF14', 'hard', 'A Tower of Sevens', 'A power tower, 7 ^ 7 ^ 7 ^ …',
    'x = 7\nforever: x = 7 ^ x\nshow 8 digits of x',
    'Same idea as the tower of 3s: once the last 2 digits stop changing, every step locks one more.'],
  ['OP-PF15', 'hard', 'A Continued Fraction', 'Fractions of the loop\'s own number.',
    'x = 1\nforever: x = 1 / (x + 2)\nshow 8 digits of x',
    'It only ever divides by numbers with no 2 or 5 in them, so each last digit depends only on the one before: 1, 7, 9, 1, 7, 9 … round forever.'],
  ['OP-PF16', 'extra_hard', 'Square Plus One', 'A quadratic loop.',
    'x = 2\nforever: x = x × x + 1\nshow x',
    'The last digit goes 2, 5, 6, 7, 0, 1, 2, 5 … and comes round, so it never settles.'],
  ['OP-PF17', 'extra_hard', 'A Square Ending in 3', 'A search that looks at every whole number.',
    'found = no   n = 0\nforever: n = n + 1   if n × n ends in 3: found = yes\nshow found',
    'No square ends in 3 (squares end in 0, 1, 4, 5, 6 or 9). The engine proves it after looking at every n, because the last digit of n comes round.'],
  ['OP-PF18', 'extra_hard', 'A Tower of Twos', 'A tower on a base with a 2 in it.',
    'x = 2\nforever: x = 2 ^ x\nshow 10 digits of x',
    'Tops grow past any number of digits, so the last digits of 2 ^ 2 ^ 2 ^ … lock in one by one.'],
  ['OP-PF19', 'extra_hard', 'The Other Idempotent', 'Working with the answer of a forever loop.',
    'x = 5\nforever: x = x × x\ny = 1 - x\nshow y\nshow y × y = y',
    'x is the idempotent ending in 5, so 1 - x is the other one, ending in 6, and it is its own square too.'],
  ['OP-PF20', 'extra_hard', 'Self Power', 'x ^ x, forever.',
    'x = 2\nforever: x = x ^ x\nshow 10 digits of x',
    '2, 4, 256, 256^256 … from step 2 the last 3 digits go round 256, 656, 056, 456, 856 every 5 steps, so x never settles.'],
];

function build() {
  const problems = P.map(([id, difficulty, title, about, code, explanation]) => ({
    id, language: 'Past Forever', difficulty, title, description: ASK + about,
    code, input: '', expected_output: F.text(code), explanation,
  }));
  const tiers = {};
  for (const p of problems) tiers[p.difficulty] = (tiers[p.difficulty] || 0) + 1;
  return {
    metadata: {
      name: 'Past Forever Output Prediction Set',
      version: '1.0',
      description: 'Predict what a Past Forever program prints. Past Forever lets a loop run forever and carries on afterward, with values read as 10-adic numbers. Same shape as EsoLang-Bench\'s esolang_output_pred.json. Every expected_output is printed by the reference engine (forever.js).',
      total_problems: problems.length,
      task_type: 'output_prediction',
      languages_covered: ['Past Forever'],
      difficulty_distribution: tiers,
      engine: 'https://github.com/connabyss/past-forever/blob/main/forever.js',
      engine_version: F.version,
      license: 'MIT',
    },
    problems,
  };
}

const want = JSON.stringify(build(), null, 2) + '\n';
if (process.argv.includes('--check')) {
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (have !== want) {
    console.error('bench/esolang-bench/past_forever_output_pred.json is out of date: run node bench/esolang-bench/build.js');
    process.exit(1);
  }
  console.log('ok: ' + P.length + ' output-prediction problems match the engine');
} else {
  fs.writeFileSync(OUT, want);
  console.log('wrote ' + path.relative(process.cwd(), OUT) + ' (' + P.length + ' problems)');
}
