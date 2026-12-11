// node tests/run.js   ->  ok: N checks
const F = require('../forever.js'), fs = require('fs'), path = require('path');
let n = 0, bad = 0;
function is(got, want, label) { n++; if (got !== want) { bad++; console.log('FAIL ' + label + '\n   got : ' + JSON.stringify(got) + '\n   want: ' + JSON.stringify(want)); } }
function has(got, part, label) { n++; if (!String(got).includes(part)) { bad++; console.log('FAIL ' + label + '\n   got : ' + JSON.stringify(got) + '\n   want it to include: ' + part); } }
const out = (src) => F.text(src);
const ex = (f) => out(fs.readFileSync(path.join(__dirname, '..', 'examples', f), 'utf8'));

// ── the five programs CH was shown, word for word
is(ex('own_square.txt'), '…918212890625\nyes  (proved)', 'ex1');
is(ex('minus_one.txt'), '…999999999999  (this is -1)\n0', 'ex2');
is(ex('one_third.txt'), '…666666666667  (this is 1/3)\n1', 'ex3');
is(ex('one_thirteenth.txt'), '…923076923077  (this is 1/13)\n1', 'ex 1/13');
is(ex('own_cubes.txt'), '0\nyes\n1\nyes\n…999999999999  (this is -1)\nyes\n'
  + '…918212890625\nyes  (proved)\n…081787109376\nyes  (proved)\n…081787109375\nyes  (proved)\n'
  + '…918212890624\nyes  (proved)\n…836425781249\nyes  (proved)\n…163574218751\nyes  (proved)', 'ex own cubes');
is(ex('past_forever.txt'), 'forever + 1\nforever × 2', 'ex4');
is(ex('search.txt'), "no  (proved)\ncan't see the end", 'ex5');

// ── digits checked against plain big-number arithmetic done a different way
function powmod(b, e, m) { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
const pad = (x, k) => '…' + String(x).padStart(k, '0');
is(out('x = 5\nforever: x = x × x\nshow 80 digits of x'), pad(powmod(5n, 2n ** 400n, 10n ** 80n), 80), 'own square from 5, 80 digits');
is(out('x = 6\nforever: x = x × x\nshow x'), 'never settles', '6 squared forever does NOT settle (its last two digits go 36, 96, 16, 56)');
{ // the twin of the own-square number, reached by a better rule
  const m = 10n ** 60n, e = powmod(5n, 2n ** 400n, m), twin = ((1n - e) % m + m) % m;
  is(out('x = 6\nforever: x = 3 × x × x − 2 × x × x × x\nshow 60 digits of x\nshow x × x = x'), pad(twin, 60) + '\nyes  (proved)', 'the twin, from 6');
  is(out('x = 5\nforever: x = 3 × x × x − 2 × x × x × x\nshow 60 digits of x\nshow x × x = x'), pad(e, 60) + '\nyes  (proved)', 'the same rule from 5');
}
is(out('x = 25\nforever: x = x × x\nshow 30 digits of x'), pad(powmod(5n, 2n ** 400n, 10n ** 30n), 30), 'from 25 lands on the same number');
{ // 1/7 by a loop: x = x × (2 − 7x), start 3 (7×3 = 21)
  const m = 10n ** 50n; let inv = 1n; for (let i = 0n; i < m; i++) { if ((7n * i) % 10n === 1n) { inv = i; break; } }
  let x = 3n; for (let i = 0; i < 60; i++) x = ((x * (2n - 7n * x)) % m + m) % m;
  is((x * 7n) % m, 1n, 'self-check of the checker');
  is(out('x = 3\nforever: x = x × (2 − 7 × x)\nshow 50 digits of x'), pad(x, 50) + '  (this is 1/7)', '1/7 by a loop');
}
{ // 1/13 by a loop: x = x × (2 − 13x), start 7 (13×7 = 91). Against 13⁻¹ mod 10^k by Euler: 13^(φ(10^k) − 1), φ(10^k) = 4·10^(k−1)
  for (const k of [8, 30, 60]) {
    const m = 10n ** BigInt(k), inv = powmod(13n, 4n * 10n ** BigInt(k - 1) - 1n, m);
    is((inv * 13n) % m, 1n, `self-check of the 1/13 checker at ${k} digits`);
    is(out(`x = 7\nforever: x = x × (2 − 13 × x)\nshow ${k} digits of x`), pad(inv, k) + '  (this is 1/13)', `1/13 by a loop, ${k} digits`);
  }
}
{ // sum of all factorials 1! + 2! + 3! + ...
  const m = 10n ** 40n; let s = 0n, f = 1n; for (let k = 1n; k <= 400n; k++) { f = f * k % m; s = (s + f) % m; }
  is(out('n = 0  f = 1  s = 0\nforever: n = n + 1   f = f × n   s = s + f\nshow f\nshow 40 digits of s'), '0\n' + pad(s, 40), 'factorials go to 0, their sum settles');
}
{ // two names feeding each other
  const e = powmod(5n, 2n ** 400n, 10n ** 30n);
  is(out('a = 5  b = 5\nforever: t = a   a = b × b   b = t × t\nshow 30 digits of a'), pad(e, 30), 'a pair that pull each other in');
}

// ── things that settle, exactly
is(out('x = 10\nforever: x = x × x\nshow x'), '0', '10 squared forever is 0');
is(out('x = 1\nforever: x = x × x\nshow x'), '1', '1 stays 1');
is(out('x = 0  p = 1\nforever: x = x + p   p = p × 10\nshow x\nshow x × 9 + 1'), '…111111111111  (this is -1/9)\n0', 'ones forever is -1/9');
is(out('x = 1  p = 1\nforever: p = p × 10   x = x + 3 × p × p\nshow x'), '…030303030301  (this is -67/33)', 'geometric with squares, later order');
is(out('x = 3\nforever: x = 10 × x + 3\nshow x\nshow x × 3'), '…333333333333  (this is -1/3)\n…999999999999  (this is -1)', 'threes forever');
is(ex('repunits.txt'), [
  '…111111111111  (this is -1/9)',
  '…222222222222  (this is -2/9)',
  '…333333333333  (this is -1/3)',
  '…444444444444  (this is -4/9)',
  '…555555555555  (this is -5/9)',
  '…666666666666  (this is -2/3)',
  '…777777777777  (this is -7/9)',
  '…888888888888  (this is -8/9)',
  '…999999999999  (this is -1)',
].join('\n'), 'repunits for 1 through 9');
is(ex('sevenths.txt'), [
  '…857142857143  (this is 1/7)',
  '…714285714286  (this is 2/7)',
  '…571428571429  (this is 3/7)',
  '…428571428572  (this is 4/7)',
  '…285714285715  (this is 5/7)',
  '…142857142858  (this is 6/7)',
].join('\n'), 'sevenths 1/7 through 6/7, side by side');
is(ex('elevenths.txt'), [
  '…909090909091  (this is 1/11)',
  '…818181818182  (this is 2/11)',
  '…727272727273  (this is 3/11)',
  '…636363636364  (this is 4/11)',
  '…545454545455  (this is 5/11)',
  '…454545454546  (this is 6/11)',
  '…363636363637  (this is 7/11)',
  '…272727272728  (this is 8/11)',
  '…181818181819  (this is 9/11)',
  '…090909090910  (this is 10/11)',
].join('\n'), 'elevenths 1/11 through 10/11, side by side');
is(out('x = 7\nforever: x = x mod 5\nshow x'), '2', 'settles by standing still');
is(out('x = 5\nforever: x = x × x\ny = x × 2\nshow y = x + x\nshow x × x × x = x\nshow x = 5\nshow (1 − x) × (1 − x) = 1 − x\nshow x × (1 − x)'), 'yes  (proved)\nyes  (proved)\nno  (proved)\nyes  (proved)\n0', 'algebra with the endless number');
is(out('x = 5  y = 0\nforever: x = x × x   y = x + 1\nshow y × y = 3 × y − 2'), 'yes  (proved)', 'a name remade from a settling one');

is(out('a = 5\nforever: a = a × a\nb = 6\nforever: b = 3 × b × b − 2 × b × b × b\nshow a + b\nshow a × b\nshow b = 1 − a'), '1\n0\nyes  (proved)', 'the twins add to 1 and multiply to 0');
is(out('a = 5\nforever: a = a × a\nb = 25\nforever: b = b × b\nshow a = b'), 'yes  (proved)', 'two loops landing on the same endless number');

// ── sums it works out exactly by finding what stays the same on every step
is(out('n = 0  f = 1  s = 0\nforever: n = n + 1   f = f × n   s = s + n × f\nshow s'), '…999999999999  (this is -1)', '1×1! + 2×2! + 3×3! + … = −1');
is(out('n = 0  f = 1  s = 0\nforever: s = s + (n × n + 1) × f   n = n + 1   f = f × n\nshow s'), '1', 'sum of (k²+1)×k! = 1');
is(out('n = 0  f = 1  s = 0\nforever: s = s + (n^3 − 4 × n + 1) × f   n = n + 1   f = f × n × n\nshow s'), '3', 'sum of (k³−4k+1)×(k!)² = 3');
is(out('n = 0  f = 1  s = 0\nforever: s = s + (n^4 + 10 × n − 3) × f   n = n + 1   f = f × n × n\nshow s'), '…999999999993  (this is -7)', 'sum of (k⁴+10k−3)×(k!)² = −7');
is(out('n = 0  f = 1  s = 0\nforever: s = s + (n^5 − 29 × n + 7) × f   n = n + 1   f = f × n × n\nshow s'), '18', 'sum of (k⁵−29k+7)×(k!)² = 18');
is(out('n = 0  f = 1  s = 0\nforever: s = s + (n^3 − 4 × n + 2) × f   n = n + 1   f = f × n × n\nshow s'), '…517069851821', 'one off, and it is no longer a whole number');
{ // the same three facts in plain whole numbers: the sum up to N is the answer plus a multiple of (N!)²
  const fact = (k) => { let r = 1n; for (let i = 2n; i <= k; i++) r *= i; return r; };
  for (const [P, val] of [[(k) => k ** 3n - 4n * k + 1n, 3n], [(k) => k ** 4n + 10n * k - 3n, -7n], [(k) => k ** 5n - 29n * k + 7n, 18n]]) {
    let s = 0n, good = true;
    for (let N = 1n; N <= 40n; N++) { s += P(N - 1n) * fact(N - 1n) ** 2n; if ((s - val) % (fact(N) ** 2n) !== 0n) good = false; }
    is(good, true, 'plain-number check of an exact sum');
  }
}
{ const m = 10n ** 40n; let p = 1n, f = 1n; for (let k = 1n; k <= 400n; k++) { f = f * k % m; p = p * (1n + f) % m; }
  is(out('n = 0  f = 1  p = 1\nforever: n = n + 1   f = f × n   p = p × (1 + f)\nshow 40 digits of p'), pad(p, 40), 'an endless product'); }
is(out('x = 2\nforever: x = x^5\nshow x^5 = x\ny = x^4\nshow y × y = y'), 'yes  (proved)\nyes  (proved)', 'fifth powers from 2');
is(out('x = 3\nforever: x = x^5\nshow x'), 'never settles', 'fifth powers from 3 only look settled for 4 digits');
has(F.text('x = 3\nforever: x = x^5\nshow x', { why: true }), 'the last 5 digits of x go round 85443, 35443', 'fifth powers from 3: the reason');
is(out('show 2^10\nshow (1 + 2)^3'), '1024\n27', 'powers');

// ── looking deeper at loops that go round: rings and liars
has(F.text('x = 0\nforever: x = x × x + 1\nwhy x'), 'going round a ring of 6 endless numbers', 'square and add 1: a ring of six');
has(F.text('x = 0\nforever: x = x × x + 6\nwhy x'), 'going round a ring of 3 endless numbers', 'square and add 6: a ring of three');
has(F.text('x = 0\nforever: x = x × x + 14557\nwhy x'), 'take 2, 2, 2, 2, 2, 2, 8, 8, 40, 200, 1000, 5000 steps', 'a liar: calm for 6 digits, then it breaks');
has(F.text('x = 0\nforever: x = x × x + 7\nwhy x'), 'take 2, 2, 8, 8, 40, 200, 1000, 5000 steps', 'square and add 7');
{ // brute force: steps for the last k digits of x = x² + c to come round, starting from 0
  const per = (c, k) => { const m = 10n ** BigInt(k); let x = 0n, i = 0; const seen = new Map(); while (!seen.has(x)) { seen.set(x, i++); x = (x * x + c) % m; } return i - seen.get(x); };
  is([1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => per(14557n, k)).join(', '), '2, 2, 2, 2, 2, 2, 8, 8, 40', 'brute-force check of the liar 14557');
  is([1, 2, 3, 4, 5, 6].map((k) => per(1n, k)).join(', '), '6, 6, 6, 6, 6, 6', 'brute-force check of the ring of six');
}

// ── things proved to never settle
is(out('x = 2\nforever: x = x × x\nshow x'), 'never settles', '2 squared forever');
has(F.text('x = 2\nforever: x = x × x\nshow x', { why: true }), 'the last 2 digits of x go round 16, 56, 36, 96 every 4 steps', '2 squared: the reason');
is(out('x = 3\nforever: x = x × x\nshow x'), 'never settles', '3 squared forever');
is(out('n = 0\nforever: n = n + 1\nshow n\nshow n + 1'), 'never settles\nnever settles', 'a plain counter never settles, and that spreads');
is(out('lamp = no\nforever: lamp = not lamp\nshow lamp'), 'never settles', "Thomson's lamp");
is(out('x = 27  found = no\nforever:\n    if x is even: x = x / 2\n    else: x = 3 × x + 1\n    if x = 1: found = yes\nshow found\nshow x'), 'yes  (proved)\nnever settles', 'Collatz from 27 reaches 1 and then goes round');
has(F.text('x = 27\nforever:\n    if x is even: x = x / 2\n    else: x = 3 × x + 1\nshow x', { why: true }), 'x goes round 4, 2, 1 without end', 'Collatz: the reason');
is(out('x = 0  s = 1\nforever: x = x + s   s = s × 3\nshow x'), 'never settles', 'adding powers of 3');
is(ex('never.txt'), 'never settles', 'a loop that never settles');
has(F.text(fs.readFileSync(path.join(__dirname, '..', 'examples', 'never.txt'), 'utf8'), { why: true }), 'the last digit of x goes round 1, 3, 7, 5 every 4 steps and never stops', 'never.txt: the reason');

// ── counting past forever
is(out('show 1 + forever = forever\nshow forever + 1 = forever\nshow forever + 1 > forever\nshow 2 × forever = forever\nshow forever × 2 = forever'), 'yes\nno\nyes\nyes\nno', 'order of adding matters past forever');
is(out('count n = 0\nforever:\n    forever: n = n + 1\nshow n'), 'forever × forever', 'forever inside forever');
is(out('count n = 0\nforever:\n    forever: n = n + 1\n    n = n + 5\nshow n\nn = n + 3\nforever: n = n + 2\nshow n'), 'forever × forever\nforever × forever + forever', 'a finite step is swallowed');
is(out('count n = 7\nforever: n = n + 3\nshow n\nshow n × 2\nshow n × forever\nshow (n + 4) × 3'), 'forever\nforever × 2\nforever × forever\nforever × 3 + 4', 'count arithmetic');
is(out('count n = forever\nshow n − 1'), 'stopped: there is no step just before forever, so that cannot be taken away', 'no step before forever');
// forever − forever has no one answer (n + forever is forever for every n): a plain line that says so, not the line
// about the step before forever; and a count can't go below 0
is(out('count n = 0\nforever: n = n + 1\nshow n − n'), 'stopped: a count past forever cannot be taken away: any whole number plus forever is forever, so there is no one answer', 'forever − forever');
is(out('count n = forever × 2\nshow n − forever'), 'stopped: a count past forever cannot be taken away: any whole number plus forever is forever, so there is no one answer', 'forever × 2 − forever');
is(out('count n = 3\nshow n − 5'), 'stopped: a count cannot go below 0: 3 − 5', 'a count below 0');
is(out('count n = 7\nshow n − 5\ncount m = forever + 3\nshow m − 2'), '2\nforever + 1', 'counts still subtract');
// palindrome(n) works as a function too, like backwards(n) (it was a keyword only, so palindrome( ) could not be read)
is(out('show palindrome(1221)\nshow palindrome(12)\nshow 121 is a palindrome'), 'yes\nno\nyes', 'palindrome( )');
is(out('count hits = 0  n = 0\nforever: n = n + 1   if n × n ends in 9: hits = hits + 1\nshow hits'), 'forever', 'squares ending in 9: without end');
is(out('count hits = 0  n = 0\nforever: n = n + 1   if n × n ends in 7: hits = hits + 1\nshow hits'), '0', 'squares ending in 7: none');
is(out('count hits = 0  x = 3\nforever:\n    if x ends in 3: hits = hits + 1\n    x = x × 10\nshow hits\nshow x'), '1\n0', 'happens once, block form');

// ── searches that run forever
is(out('found = no  n = 0\nforever: n = n + 1   if n × n = 2: found = yes\nshow found'), 'no  (proved)', 'no whole number squares to 2');
is(out('found = no  n = 0\nforever: n = n + 1   if n × n = 49: found = yes\nshow found'), 'yes  (found at step 7)', 'found by looking');
is(out('found = no  p = 1\nforever: p = p × 2   if p ends in 3: found = yes\nshow found'), 'no  (proved)', 'no power of 2 ends in 3');
is(out('found = no  p = 1\nforever: p = p × 2   if p ends in 2024: found = yes\nshow found'), 'no  (proved)', 'no power of 2 ends in 2024');
is(out('found = no  p = 1\nforever: p = p × 2   if p ends in 736: found = yes\nshow found'), 'yes  (found at step 36)', 'a power of 2 ending in 736');
is(out('found = no  p = 1\nforever: p = p × 7   if p ends in 99999: found = yes\nshow found'), 'no  (proved)', 'powers of 7');
is(out('found = no  a = 1  b = 1\nforever: t = a + b   a = b   b = t   if b × b = 2 × a × a + 7: found = yes\nshow found'), 'yes  (found at step 3)', 'found among Fibonacci numbers');
is(out('found = no  n = 0\nforever: n = n + 1   if (n × n − 13) × (n × n − 17) × (n × n − 221) = 0: found = yes\nshow found'), "can't see the end", 'honest when it cannot tell (this one has a match on every clock but none in whole numbers)');

// ── after a loop it could not see through
is(out('x = 196\nforever: x = x + backwards(x)\nshow x\nshow x + 1\nshow x = 5'), "can't see the end\ncan't see the end\ncan't see the end", 'the unseen spreads');
is(out('x = 196\nforever: x = x + backwards(x)\ny = 0\nforever: y = y + x\nshow y'), "can't see the end", 'a loop leaning on the unseen');

// ── plain arithmetic
is(out('show 2 + 3 × 4\nshow (2 + 3) × 4\nshow 7 − 10\nshow 1 / 3\nshow 1 / 3 + 2 / 3\nshow 10 / 2\nshow 17 mod 5'), '14\n20\n…999999999997  (this is -3)\n…666666666667  (this is 1/3)\n1\n5\n2', 'sums');
is(out('show 1 / 2'), 'stopped: 2 does not go into 1. Here you can divide by anything except what has a 2 or a 5 left over underneath', '1/2 does not exist here');
is(out('x = 5\nforever: x = x × x\nshow x < 3'), 'stopped: endless numbers have no bigger or smaller, only the same or different', 'no order on endless numbers');
is(out('show y'), 'stopped: line 1: y has no value yet', 'unknown name');
is(out('x = 3\nrepeat 4: x = x × x\nshow x\nshow backwards(1230)\nshow 12321 is a palindrome'), '43046721\n321\nyes', 'repeat and helpers');
// towers on 2, 5, 10 … (a fresh Claude Opus agent found x = 2 ^ x, GitHub Copilot found x = 10 ^ x, 2026-11-18).
// The 30 digits were worked out separately with Euler's theorem in Python.
is(out('x = 0\nforever: x = 2 ^ x\nshow 30 digits of x\nshow 2 ^ x = x'), '…159853338098615075353432948736\nyes  (proved)', 'tower of 2s settles');
is(out('x = 0\nforever: x = 5 ^ x\nshow 30 digits of x'), '…159083587117493152618408203125', 'tower of 5s settles');
{ // #52: x × x = x on a tower of 5s took 43 s, because "same?" always worked out 1000 digits first
  const t0 = Date.now(), got = out('x = 6\nforever: x = 5 ^ x\nshow x × x = x');
  is(got, 'no  (proved)', 'tower of 5s: x × x is not x (#52)');
  is(Date.now() - t0 < 3000, true, 'tower of 5s: x × x = x answers in under 3 s, not 43 (#52)');
}
is(out('x = 3\nforever: x = 12 ^ x\nshow 30 digits of x'), '…359135848584931714421454012416', 'tower of 12s settles');
is(out('x = 0\nforever: x = 10 ^ x\nshow x'), '…000000000000', 'tower of 10s settles on 0');
is(out('x = 0\nforever: x = 2 ^ x\nshow 2 ^ (x + 1)').startsWith('stopped: a power with an endless'), true, 'a 2 on the bottom still needs a top known to be huge');
is(out('x = -3\nforever: x = 2 ^ x\nshow x').startsWith('stopped'), true, 'a tower of 2s from a minus number is refused');
// towers with a fixed number added (the census, 12-09): the same lock-one-more rule, digits checked against a hand
// computation in Python (lambda walked down from 10^12) and siege/check.py's Carmichael proof
is(out('x = 0\nforever: x = 2 ^ x + 3\nshow 30 digits of x'), '…213239954784512519836425781251', 'a tower of 2s plus 3 settles');
is(out('x = 0\nforever: x = 6 ^ x + 5\nshow x'), '…734657581061', 'a tower of 6s plus 5 settles');
is(out('x = 0\nforever: x = 10 ^ x + 0\nshow x'), '…000000000000', 'a tower of 10s plus 0 settles on 0');
is(out('x = 5\nforever: x = 2 ^ x - 3\nshow x'), "can't see the end", 'a minus can shrink the top, so no tower rule');
// two Opus agents (2026-11-18): c = 5^45 − 2 is calm for 46 digits, so the hunt shows ring of 2 though it goes wild
// at digit 47. The label stays (it is what the hunt saw), but its why must not call it a proof.
{ const h = F.text('hunt c from 0 to 9:\n    x = 0\n    forever: x = x × x + c\n    show x', { why: true });
  is(/ring of N: that means every digit I looked at, 40 deep, came round every N steps, which is what I saw, not a proof/.test(h), true, 'a hunt says its rings are not proofs'); }
// a ring is proved to keep its length when the step's slopes round its last digit's ring multiply to a number ending
// in 0 (the contraction rule, run on the whole ring). It must fire for x × x + 1, and never for the liar 5^45 − 2
// (slopes 2 × 7 × 2 × 2: no 0), nor for a loop that leans on another restless name.
has(F.text('x = 0\nforever: x = x × x + 1\nwhy x'), 'And that is proved: the slopes of the step at 0, 1, 2, 5, 6, 7 multiply to a number ending in 0', 'a ring through a flat spot is proved');
{ const t = F.text('x = 0\nforever: x = x × x + ' + (5n ** 45n - 2n) + '\nwhy x');
  is(/As far as I can see, x is going round a ring of 2/.test(t) && !/proved/.test(t), true, 'the liar 5^45 - 2 keeps "as far as I can see"'); }
{ const t = F.text('x = 0\ny = 0\nforever:\n  y = 4 - y\n  x = x × x + y\nwhy x');
  is(/As far as I can see/.test(t) && !/proved/.test(t), true, 'a ring that leans on another restless name is not proved'); }
{ // every proved ring, checked by brute force on its last 1, 5, 20 and 60 digits
  const per = (f, m) => { const seen = new Map(); let x = 0n, k = 0; while (!seen.has(x)) { seen.set(x, k); x = ((f(x) % m) + m) % m; k++; } return k - seen.get(x); };
  let proved = 0, wrong = [];
  for (const p of [2, 3, 4, 5]) for (let c = -20; c <= 60; c++) {
    const m = /ring of (\d+) endless numbers forever/.exec(F.text('x = 0\nforever: x = ' + Array(p).fill('x').join(' × ') + (c < 0 ? ' - ' + -c : ' + ' + c) + '\nwhy x'));
    if (!m) continue; proved++;
    for (const j of [1, 5, 20, 60]) if (per((x) => x ** BigInt(p) + BigInt(c), 10n ** BigInt(j)) !== +m[1]) { wrong.push(p + ',' + c + ' at ' + j); break; }
  }
  is(proved > 100 && wrong.length === 0, true, 'proved rings hold on 60 digits (' + proved + ' proved, wrong: ' + wrong.join('; ') + ')');
}
// Copilot (2026-11-19): y = 2 × x − y with x a settled endless number comes back to y every 2 steps, exactly, but
// the ring proof only took fixed whole numbers. It now takes settled names too, and proves rings that come back
// exactly (checked as algebra), in separate loops or the same one. x − 3 × y (Copilot's second probe) goes wild.
has(F.text('x = 5\nforever: x = x × x\ny = 1\nforever: y = 2 × x - y\nwhy y'), 'And that is proved: doing the step 2 times in a row gives back exactly y', 'a ring that comes back exactly, leaning on a settled endless number');
has(F.text('x = 5\ny = 1\nforever:\n  x = x × x\n  y = 2 × x - y\nwhy y'), 'And that is proved: doing the step 2 times in a row gives back exactly y', 'the same, with x settling in the same loop');
has(F.text('x = 5\nforever: x = x × x\ny = 0\nforever: y = y × y + x\nwhy y'), 'And that is proved: the slopes of the step at 0, 5 multiply to a number ending in 0', 'slopes, with a settled endless number in the step');
{ const t = F.text('x = 5\nforever: x = x × x\ny = 1\nforever:\n  y = 3 × y + x\n  y = 2 × x - y\nwhy y');
  is(/take 4, 20, 200, 2000/.test(t) && !/proved/.test(t), true, 'x − 3 × y goes wild, and nothing is called proved'); }
// Copilot (2026-11-19): a branch test with and, or or not got no answer. Each part reads only last digits, so the
// whole test does too.
is(out('x = 10\nforever:\n  if x is even and x ends in 0: x = x × x\nshow x'), '0', 'and in a branch test');
is(out('x = 10\nforever:\n  if x is even or x ends in 3: x = x × x\nshow x'), '0', 'or in a branch test');
is(out('x = 3\nforever:\n  if not x is even: x = x + 1\nshow x'), '4', 'not in a branch test');
is(out('x = 7\nforever:\n  if x ends in 7 or x ends in 1: x = 3 × x\n  else: x = x + 1\nshow x'), 'never settles', 'or with else: a ring of 6 on the last digit');
// the checker's two-name sweep (2026-11-19): x = 5 + 10 × y + 2 × y × y, with y the endless root of y = 5 + 10 × y × y,
// is 4 + 51 × y / 5 by y's own rule: a 5 underneath, so its digits came out empty and the run crashed. Checked
// against plain iteration.
is(out('x = 8\ny = (0 − 9)\nforever:\n  x = 5 + 10 × y + 2 × y × y\n  y = 5 + 10 × y × y\nshow 30 digits of x'), '…411752665613729308205119632605', 'a 5 underneath that cancels: no crash');
is(out('x = 1\ny = (0 − 5)\nforever:\n  x = (0 − 9) + (0 − 1) × y + (0 − 10) × y × y\n  y = 5 + (0 − 10) × x + 4 × y × y\nshow 30 digits of x'), '…137439875059769145678143241596', 'the same crash, in a loop where y reads x');
// blind breaker agents (2026-11-19). 1: a = a × a after forever doubles the power of forever every step; at 2^1024
// it became forever^Infinity, Infinity × 2 = Infinity looked like a loop at rest, and a = b said yes. The top of
// that climb is forever ^ forever, which the language can't write: it must say so, never print Infinity.
{ const t = out('count a = 0\nforever: a = a + 1\nforever: a = a × a\nshow a\ncount b = a\nforever: b = b × b\nshow a = b');
  is(t.includes('Infinity') || t.includes('yes'), false, 'a count whose power of forever keeps doubling is not called settled: ' + t); }
has(F.text('count a = 0\nforever: a = a + 1\nforever: a = a × a\nwhy a'), 'the top of that climb is forever ^ forever', 'and it says why');
is(out('count a = 0\nforever: a = a + 1\nrepeat 10: a = a × a\nshow a'), 'forever^1024', 'a power of forever that fits is still exact');
is(out('count a = 0\nforever: a = a + 1\nrepeat 1100: a = a × a\nshow a').startsWith('stopped: a count past forever got a power of forever too big'), true, 'outside a forever loop it stops with a clear message');
// 2: a flag first set inside the loop (no value before it) crashed the watcher.
is(out('n = 0\nforever:\n  n = n + 1\n  if n ends in 7: found = yes\nshow found'), 'yes  (found at step 7)', 'a flag with no start value, set inside the loop');
// Copilot (2026-11-18): c = 8 looks settled in its last digit (0, 8, 2, 2…) but its last 2 digits go round 72, 92.
is(out('x = 0\nforever: x = x × x + 8\nshow x'), 'never settles', 'x × x + 8 is not fooled by its calm last digit');
// Copilot (2026-11-18): repeat 10 ^ 64 had no time limit and froze the page. It now stops with a clear message.
is(/^stopped: line 2: repeat ran out of time after \d+ rounds\. To loop forever, write forever:$/m.test(F.text('x = 0\nrepeat 3000000: x = x + 1\nshow x', { repeatMs: 1 })), true, 'repeat stops when it runs out of time');
is(F.text('x = 0\nrepeat 1000: x = x + 1\nshow x', { repeatMs: 1000 }), '1000', 'a short repeat still finishes');
is(out('a = 4\nif a is even: show 1\nelse: show 2\nif a is odd: show 1 else: show 2'), '1\n2', 'if and else');
is(out('n = 0\nforever: n = n + 1   show n'), '1\n2\n3\n4\n… and so on, forever', 'show inside forever');

// ── random loops: every "settled" and every "never settles" is checked by brute force
{
  let seed = 12345; const rnd = (k) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; };
  let settled = 0, restless = 0, unseen = 0;
  for (let trial = 0; trial < 400; trial++) {
    const f = trial % 2 ? 1 : [5, 10, 2][rnd(3)];
    const a = (rnd(21) - 10) * f, b = (rnd(21) - 10) * f, c = rnd(21) - 10, x0 = rnd(40) - 10;
    const src = 'x = ' + (x0 < 0 ? '0 − ' + -x0 : x0) + '\nforever: x = ' + (a < 0 ? '0 − ' + -a : a) + ' × x × x + ' + (b < 0 ? '0 − ' + -b : b) + ' × x + ' + (c < 0 ? '0 − ' + -c : c) + '\nshow 25 digits of x';
    const got = out(src).split('  (')[0];
    const m = 10n ** 25n; let x = BigInt(x0); const tail = [];
    for (let i = 0; i < 700; i++) { x = (((BigInt(a) * x * x + BigInt(b) * x + BigInt(c)) % m) + m) % m; if (i >= 600) tail.push(x); }
    const still = tail.every((t) => t === tail[0]);
    if (got === 'never settles') { restless++; n++; if (still) { bad++; console.log('FAIL said never settles but brute force settles:\n' + src); } }
    else if (got === "can't see the end") unseen++;
    else {
      settled++; n++;
      const want = /^\d+$/.test(got) ? got : null;
      const brute = pad(tail[0], 25);
      if (!still || (want === null ? got !== brute : BigInt(want) % m !== tail[0])) { bad++; console.log('FAIL settled value wrong:\n' + src + '\n got ' + got + '\n brute ' + brute + ' still=' + still); }
    }
  }
  n++; if (settled < 40 || restless < 40) { bad++; console.log('FAIL random loops too one-sided: settled ' + settled + ', restless ' + restless + ', unseen ' + unseen); }
  console.log('random loops: ' + settled + ' settled, ' + restless + ' never settle, ' + unseen + " can't see the end (all settled / never-settles answers brute-force checked)");
}

// ── hunt: one line tries a whole range and sorts the answers
{
  const H = (body, lo = 0, hi = 99) => 'hunt c from ' + lo + ' to ' + hi + ':\n    ' + body.split('\n').join('\n    ');
  is(out(H('x = 0\nforever: x = x × x + c\nshow x')),
    'hunt c from 0 to 99: tried 100 numbers, 5 kinds of answer\n' +
    '  settles     10   0, 10, 20, 30, 40, 50, 60, 70, …\n' +
    '  ring of 6   10   1, 11, 21, 31, 41, 51, 61, 71, …\n' +
    '  goes wild   40   2, 3, 7, 8, 12, 13, 17, 18, …\n' +
    '  ring of 2   30   4, 5, 9, 14, 15, 19, 24, 25, …\n' +
    '  ring of 3   10   6, 16, 26, 36, 46, 56, 66, 76, …', 'hunt: liar loops sort by last digit');
  // every square checked one by one against the same program written without hunt
  const r = F.run(H('x = 0\nforever: x = x × x + c\nshow x', 0, 59)), items = r.lines[0].hunt.items;
  is(items.length, 60, 'hunt: one item per number');
  for (const it of items) {
    const single = F.run('x = 0\nforever: x = x × x + ' + it.c + '\nshow x').lines[0];
    const kind = single.text === 'never settles' ? (/ring of (\d+)/.test(single.why) ? 'ring of ' + single.why.match(/ring of (\d+)/)[1] : /take [\d, ]+ steps/.test(single.why) ? 'goes wild' : 'never settles') : "can't see the end" === single.text ? "can't see the end" : 'settles';
    is(it.group, kind, 'hunt agrees with the single loop for c = ' + it.c);
    if (it.value !== undefined) is(it.value, single.text, 'hunt value for c = ' + it.c);
  }
  // yes / no answers, and names from outside the hunt
  is(out('k = 3\nhunt c from 1 to 6:\n    show c × k ends in 2'), 'hunt c from 1 to 6: tried 6 numbers, 2 kinds of answer\n  no   5   1, 2, 3, 5, 6\n  yes  1   4', 'hunt: yes/no and an outside name');
  // the hunt leaves nothing behind
  is(out('x = 7\nhunt c from 0 to 3:\n    x = c\n    show x\nshow x'), 'hunt c from 0 to 3: tried 4 numbers, 1 kind of answer\n  settles  4   0, 1, 2, 3\n7', 'hunt: names inside do not leak out');
  has(out('hunt c from 0 to 3:\n    x = c'), 'a hunt needs a show line inside it', 'hunt: needs a show');
  has(out('hunt c from 5 to 3:\n    show c'), 'at least as big', 'hunt: backwards range');
  has(out('hunt c from 0 to 5000:\n    show c'), 'at most 2000', 'hunt: range cap');
  has(out('hunt c from 0 to 3:\n    show c +'), 'line 2', 'hunt: a typo is still a typo');
  has(F.text(H('x = c + 89\nforever: x = x + backwards(x)\nshow x', 0, 50), { huntMs: 300 }), 'ran out of time after c = ', 'hunt: time budget');
  is(out('hunt c from 1 to 3: show c × c'), 'hunt c from 1 to 3: tried 3 numbers, 1 kind of answer\n  settles  3   1, 2, 3', 'hunt on one line');
  // the dividing hunt: 1/3 when c ends in 7, and a half-and-third mix when c is even
  const t = F.run(H('x = c\nforever: x = x × (2 − 3 × x)\nshow x', 0, 99)).lines[0].hunt;
  is(t.items.filter((x) => x.group === 'settles').map((x) => Number(x.c) % 10).every((d) => d === 0 || d === 2 || d === 7), true, 'hunt thirds: settles only for c ending in 0, 2 or 7');
  is(t.items.find((x) => x.c === '7').value, '…666666666667  (this is 1/3)', 'hunt thirds: 7 lands on 1/3');
}

// ── hunt ... ends in: look only at numbers ending in some digits (the zoom)
{
  const r = F.run('hunt c from 0 to 9 ends in 57:\n    show c'), h = r.lines[0].hunt;
  is(h.items.map((x) => x.c).join(','), '57,157,257,357,457,557,657,757,857,957', 'ends in: the numbers tried');
  is(r.lines[0].text.split('\n')[0], 'hunt c from 0 to 9 ends in 57: tried 10 numbers, 1 kind of answer', 'ends in: head line');
  is(F.run('hunt c from 0 to 2 ends in 007:\n    show c').lines[0].hunt.items.map((x) => x.c).join(','), '7,1007,2007', 'ends in: leading zeros count');
  is(out('show 57 ends in 7'), 'yes', 'ends in still works as a test');
  const z = F.run('hunt c from 0 to 99 ends in 557:\n    x = 0\n    forever: x = x × x + c\n    show x').lines[0].hunt.items;
  const tame = (it) => { let t = 0; while (t < it.wild.length && it.wild[t] === it.wild[0]) t++; return t; };
  const best = z.filter((x) => x.wild).sort((a, b) => tame(b) - tame(a))[0];
  is(best.c + ':' + tame(best), '14557:6', 'zooming on ...557 finds the record liar 14557');
}

// ── looking deeper goes 40 digits, not 9: a 10-digit liar is not mistaken for a ring (CH found this by zooming)
{
  const w = F.run('x = 0\nforever: x = x × x + 406530182\nshow x').lines[0].why;
  has(w, 'take 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 8, 8, 40', '406530182 keeps a ring for 10 digits, then goes wild');
  const h = F.run('hunt c from 0 to 99 ends in 6530182:\n    x = 0\n    forever: x = x × x + c\n    show x').lines[0].hunt;
  is(h.groups.map((g) => g.label + ' ' + g.count).join(', '), 'goes wild 100', 'the zoomed view ending in 6530182 has no fake rings');
  has(F.run('x = 0\nforever: x = x × x + 1\nshow x').lines[0].why, 'the last 1 to 40 digits all come round every 6 steps', 'a true ring is checked 40 digits deep');
}

// ── Break it #1 (Leo AI): a loop that starts on its own answer settles at once, proved by the rule, not digits
{
  const E = 'e = 5\nforever: e = e × e\nf = 1 - e\n';
  is(out(E + 'y = f\nforever: y = y × y\nshow y'), '…081787109376', "squaring the 6-twin forever settles (it is already its own square)");
  has(F.run(E + 'y = f\nforever: y = y × y\nshow y').lines[0].why, 'gives back exactly what it started with', 'and it says why');
  is(out(E + 'y = e\nforever: y = y × y\nshow y'), '…918212890625', 'same for the 5-twin');
  is(out(E + 'r = e - f\nforever: r = r × r × r\nshow r'), '…836425781249', 'the odd square root of 1 is still under cubing');
  is(out(E + 'r = e - f\nforever: r = r × r\nshow r'), '1', 'squaring the odd square root of 1 settles on 1 after one step');
  is(out(E + 'a = e\nb = f\nforever: t = a   a = b   b = t\nshow a'), 'never settles', 'swapping the twins forever never settles');
  is(out(E + 'y = e + 1\nforever: y = y × y\nshow y'), "can't see the end", 'a start that is not at rest is not claimed');
  is(out(E + 'y = e\nforever: show y   y = y × y').split('\n')[1], '… and so on, forever', 'a show inside still prints');
}

// ── Break it #2 (GPT Luna): a big number can hide what happens past 40 digits, so look as deep as the loop's own numbers
{
  const M = '1' + '0'.repeat(40);
  const r = F.run('M = ' + M + '\nx = 0\nforever: x = (M + 1) × x + M\nshow x').lines[0];
  is(r.text, 'never settles', "Luna's loop: the 41st digit goes round, so it never settles");
  has(r.why, 'the last 40 digits of x stay put, but the digit to their left goes round 0, 1, 2, 3, 4, 5, 6, 7, 8, 9', 'and it names the digit that moves');
  is(out('M = ' + M + '\nx = 1 + M\nforever: x = x × x\nshow x'), 'never settles', '1 + M squared forever: digit 41 goes 2, 4, 8, 6');
  is(out('M = ' + M + M + '\nx = 0\nforever: x = (M + 1) × x + M\nshow x'), 'never settles', 'the same trick 81 digits deep');
  is(out('M = ' + M + '\nx = 0\nforever: x = M × x + 1\nshow x').split('  ')[0], '…000000000001', 'a big multiplier that pulls digits together still settles');
}

// ── a straight-line loop that settles shows its exact fraction, like a one-name loop does (Luna test 5)
is(out('x = 0\ny = 0\nforever: t = x   x = y   y = 10 × t + 1\nshow x\nshow y'), '…111111111111  (this is -1/9)\n…111111111111  (this is -1/9)', 'two names passing a number back and forth settle on exactly -1/9');
is(out('x = 1\ny = 2\nforever: x = 10 × y + 3   y = 20 × x + 7\nshow x'), '…' + (() => { const m = 10n ** 12n; let x = 1n, y = 2n; for (let i = 0; i < 200; i++) { x = (10n * y + 3n) % m; y = (20n * x + 7n) % m; } return String(x).padStart(12, '0'); })() + '  (this is -73/199)', 'a coupled pair names its fraction');

// ── Gemma's probe: a decimal point gets a clear answer, not a crash or a rounded guess
is(out('x = 1\nforever: x = x + 0.1\nshow x'), 'stopped: line 2: there are no decimal points here. Numbers grow to the left, not the right, so 0.1 would be 1 ÷ 10, and nothing here can be divided by 10 (it has a 2 and a 5 in it). Try 1 / 3 or 1 / 7 instead', '0.1 is explained');

// ── towers: a number on top of a power.  3 ^ 3 ^ 3 ^ … forever is where Graham's number gets its last digits
{
  // checked a different way: the tower one floor at a time, each floor worked out on the last 70 digits, using that
  // 3 ^ (4 × 5^69 × 2^68) = 1 on the last 70 digits (Carmichael), which this test checks first
  const m = 10n ** 70n, lam = 4n * 5n ** 69n * 2n ** 68n / 4n;
  is(powmod(3n, lam, m), 1n, '3 comes back to 1 on the last 70 digits after λ(10^70) steps');
  let t = 3n; for (let i = 0; i < 100; i++) t = powmod(3n, t % lam, m);
  const g60 = String(t % 10n ** 60n).padStart(60, '0');
  is(out('x = 3\nforever: x = 3 ^ x\nshow 60 digits of x'), '…' + g60, "3 ^ 3 ^ 3 … forever: 60 digits, floor by floor");
  is(g60.slice(-10), '2464195387', "and they end in Graham's number's famous last ten digits");
  // OEIS A133613 (Graham's number's digits from the right), the 105 terms on oeis.org/A133613/list, 2026-11-16
  is(out('x = 3\nforever: x = 3 ^ x\nshow 105 digits of x'), '…615089404248265018193851562535796399618993967905496638003222348723967018485186439059104575627262464195387', 'all 105 digits listed on the OEIS match');
  is(out('x = 3\nforever: x = 3 ^ x\nshow 3 ^ x = x'), 'yes  (proved)', 'the tower is 3 ^ itself, proved');
  has(F.run('x = 3\nforever: x = 3 ^ x\nshow x').lines[0].why, 'every step locks in one more digit for good', 'and it says how it knows');
  is(out('x = 3\nforever: x = 3 ^ x\nshow 1000 digits of x').length, 1001, 'a thousand digits come back quickly');
  is(out('show 3 ^ 7625597484987'), '…' + String(powmod(3n, 7625597484987n, 10n ** 12n)).padStart(12, '0') + '  (the end of a whole number with about 3,638,334,640,025 digits)', 'a tower of four 3s, its last 12 digits, and how long it is');
  is(out('show (0 − 2) ^ 9999'), '…' + String(((-(2n ** 9999n)) % 10n ** 12n + 10n ** 12n) % 10n ** 12n).padStart(12, '0') + '  (this is minus a whole number with about 3,010 digits)', 'a huge minus power says it is minus');
  // night shift bug hunt: a settled tower fed back into the same loop said "never settles", because the engine
  // compared the number with itself by digits instead of knowing it is the same number
  is(out('x = 3\nforever: x = 3 ^ x\ny = x\nforever: y = 3 ^ y\nshow y\nshow y = 3 ^ y'), '…262464195387\nyes  (proved)', 'a tower that is already at rest stays at rest');
  is(out('x = 3\nforever: x = 3 ^ x\nforever: x = 3 ^ x\nshow x'), '…262464195387', 'running the tower loop twice changes nothing');
  is(out('x = 0\nforever: x = 7 ^ x\nshow x'), '…' + String((() => { let y = 0n; for (let i = 0; i < 40; i++) y = powmod(7n, y, 10n ** 12n); return y; })()).padStart(12, '0'), 'a tower of 7s');
  is(out('x = 1/7\nforever: x = 9 ^ x\nshow x').startsWith('…'), true, 'an endless fraction can go on top');
  is(out('x = 1\nforever: x = 3 ^ x + x\nshow x'), 'never settles', 'x = 3 ^ x + x: its last 2 digits go round 50 steps');
  { let y = 1n; const M = 10n ** 40n; for (let i = 0; i < 200; i++) y = (powmod(3n, y, M) + 1n) % M;
    is(out('x = 1\nforever: x = 3 ^ x + 1\nshow 40 digits of x'), '…' + String(y).padStart(40, '0'), 'x = 3 ^ x + 1 settles too (it once said "too big")'); }
  is(out('x = 1\nforever: x = 3 ^ x + 1\nshow 301 digits of x'), 'stopped: I can only work out the last 300 digits of x', 'the slower towers say how far they go');
  // this was "can't see the end" until 2026-11-18: towers on 2, 5, 10 … now settle by their own rule (see bigTowerLoop)
  is(out('x = 2\nforever: x = 2 ^ x\nshow x'), '…353432948736', 'a tower of 2s settles, from any start');
  is(out('x = 5\nforever: x = x × x\nshow 5 ^ x'), 'stopped: a power with an endless number or a huge number on top needs an ordinary whole number at the bottom with no 2 or 5 in it, like 3, 7 or 11', 'an endless top needs a bottom with no 2 or 5');
  is(out('show 2 ^ 3 ^ 2'), '512', 'towers read from the top down');
  is(out('show 2 ^ 64 ^ 2 = 2 ^ 4096'), 'yes', 'a 1,234-digit power is still worked out exactly');
  is(out('show 3 ^ -1'), '…666666666667  (this is 1/3)', 'a minus number on top divides');
  is(out('show (0 − 1) ^ 99999999999999'), '…999999999999  (this is -1)', 'minus one to a huge power');
  is(out('x = 5\nshow x ^ 100'), 'stopped: line 2: a power of a name can be 64 at most', 'a name to a big power is still capped');
  is(ex('towers.txt'), [
    '…353432948736',
    '…262464195387',
    '…290411728896',
    '…618408203125',
    '…227447238656',
    '…511565172343',
    '…416895225856',
    '…597392745289',
  ].join('\n'), 'towers of 2 through 9, side by side');
}

// ── night shift bug hunt: asking for a huge number of digits froze the page (100000 digits of the own square)
is(out('x = 5\nforever: x = x × x\nshow 100000 digits of x'), 'stopped: line 3: I show at most 2000 digits at a time', 'a digit count that would freeze the page gets a clear answer');
is(out('x = 5\nforever: x = x × x\nshow 2000 digits of x').length, 2001, '2000 digits still work');
has(out('x = 5\nforever: x = x × x\nshow 0 digits of x'), 'at least 1 digit', 'show 0 digits gets a clear error');
has(out('x = 5\nforever: x = x × x\nsing 0 digits of x'), 'at least 1 digit', 'sing 0 digits gets a clear error');
is(out('x = 5\nforever: x = x × x\nshow 1 digits of x'), '…5', 'show 1 digits of x still works');

// ── found by an explorer agent in a GitHub Codespace (Nov 2026): loops that branch on their own last digits, and
// y = 10 × y + (an endless number). Both used to say "can't see the end".
is(out('x = 0\nforever:\n  if x is even: x = x + 1\n  else: x = x + 3\nshow x'), 'never settles', 'if even add 1, else add 3: never settles');
has(F.text('x = 0\nforever:\n  if x is even: x = x + 1\n  else: x = x + 3\nwhy x'), 'goes round 0, 1, 4, 5, 8, 9, 2, 3, 6, 7 every 10 steps', 'the if/else loop: the reason is its last digit going round');
is(out('x = 1\nforever:\n  if x is even: x = x × 10\n  else: x = x × x + 1\nshow x'), '0', 'if even times 10, else square and add 1: settles on 0');
has(F.text('x = 1\nforever:\n  if x is even: x = x × 10\n  else: x = x × x + 1\nwhy x'), 'from step 2 on it stays the same', 'the settling if/else loop says from when the test is frozen');
is(out('x = 3\nforever:\n  if x is odd: x = x × 10 + 5\nshow x'), '…555555555555  (this is -5/9)', 'an if with no else, frozen on odd, settles exactly');
is(out('x = 0\nforever:\n  if x ends in 25: x = x + 100\n  else: x = x + 5\nshow x'), 'never settles', 'ends in 25: once frozen it only adds 100, so it never settles');
is(out('x = 5\nforever: x = x × x\ny = 0\nforever: y = 10 × y + x\nshow y\nshow 9 × y + x'), '…786865234375\n0', 'y = 10 × y + an endless number settles on −x ÷ 9');
has(F.text('x = 5\nforever: x = x × x\ny = 0\nforever: y = 10 × y + x\nwhy y'), 'leaves alone is −x ÷ 9', 'y = 10 × y + x: the reason names −x ÷ 9');
is(out('x = 5\nforever: x = x × x\ny = 3\nforever: y = 20 × y + x × x + 1\nshow y'), '…162199321546', 'y = 20 × y + x × x + 1 settles to the digits Python gets');
is(out('x = 0\ny = 0\nforever:\n  x = x + 1\n  y = 10 × y + x\nshow y'), 'never settles', 'leaning on a counter still never settles');

// ── counts that only climb (explorer agent, Nov 2026): after forever a count is the top of its climb
is(out('count f = 2\nforever: f = f × f\nshow f'), 'forever', '2, 4, 16, 256 … squared forever ends at forever');
is(out('count z = 0\nforever: z = z × z + 1\nshow z'), 'forever', 'z × z + 1 from 0 climbs to forever');
is(out('count w = 1\nforever: w = w × w\nshow w'), '1', '1 squared forever stays 1');
is(out('count a = 0\nforever: a = a + 1\ncount b = 0\nforever: b = b + a\nshow b'), 'forever × forever', 'adding a count made by an earlier loop: forever × forever');
is(out('count x = forever + 3\nforever: x = x × 2\nshow x'), 'forever × forever', 'doubling forever + 3 forever climbs to forever × forever');
is(out('count d = forever\nforever: d = d × forever\nshow d'), "can't see the end", 'times forever, forever: the top is forever ^ forever, which it cannot write yet');
has(F.text('count d = forever\nforever: d = d × forever\nwhy d'), 'forever ^ forever, a number this language can\'t write yet', 'and it says why');
is(out('count a = forever\ncount k = 0\nx = 0\nforever:\n  x = x + 1\n  if x ends in 3: k = k + a\nshow k'), 'forever × forever', 'a count that adds an outside count some of the time');

// ── x = x ^ x (explorer agent, Nov 2026): once x is big, its last k digits only need the last k digits of x
is(out('x = 2\nforever: x = x ^ x\nshow x'), 'never settles', 'x ^ x from 2 never settles');
has(F.text('x = 2\nforever: x = x ^ x\nwhy x'), 'the last 3 digits of x go round 256, 656, 056, 456, 856 every 5 steps', 'x ^ x from 2: the 3-digit ring');
has(F.text('x = 3\nforever: x = x ^ x\nwhy x'), 'go round 03, 27 every 2 steps', 'x ^ x from 3: the 2-digit ring');
// x ^ x with a fixed number added (the census, 12-09; Siege issue #128 found x = x ^ x + 13 from 2)
is(out('x = 2\nforever: x = x ^ x + 13\nshow x'), 'never settles', 'x ^ x + 13 from 2 never settles');
has(F.text('x = 2\nforever: x = x ^ x + 13\nwhy x'), 'every 6 steps', 'x ^ x + 13: the 2-digit ring of 6');
is(out('x = 1\nforever: x = x ^ x + 1\nshow x'), 'never settles', 'x ^ x + 1 from 1 grows, then never settles');
is(out('x = 1\nforever: x = x ^ x + 0\nshow x'), '1', 'x ^ x from 1 stays 1');
// fractions of the loop's own number (the census, 12-09)
is(out('x = 1\nforever: x = 1 / (x + 2)\nshow x'), 'never settles', '1 / (x + 2) never settles');
has(F.text('x = 1\nforever: x = 1 / (x + 2)\nwhy x'), 'every 3 steps', '1 / (x + 2): the last digit goes round 3 values');
// the root of x × x = x + 10 that ends in 1, by Hensel's lemma in Python: …368379351911
is(out('x = 1\nforever: x = 10 / x + 1\nshow x'), '…368379351911', '10 / x + 1 settles, one more digit each step');
is(out('x = 3\nforever: x = 1 + 20 / x\nshow 40 digits of x'), '…8064981036959579796530306339263916015621', '1 + 20 / x settles too');
is(out('x = 1\nforever: x = 1 / (x + 1)\nshow x').startsWith('stopped'), true, 'dividing by 2 still stops');
// growing loops with the loop's own number in a power's top (the census, 12-09); siege/check.py proves the same rings
is(out('x = 2\nforever: x = 2 ^ x + x\nshow x'), 'never settles', '2 ^ x + x never settles');
has(F.text('x = 2\nforever: x = 2 ^ x + x\nwhy x'), 'every 25 steps', '2 ^ x + x: the 2-digit ring of 25');
is(out('x = 0\nforever: x = 2 ^ x + 1 + 2\nshow x'), '…836425781251', 'a tower with its fixed part split up (2 ^ x + 1 + 2) is the same tower');
is(out('x = 0\nforever: x = 2 ^ x + (1 / 3 + 8 / 3)\nshow x'), '…836425781251', 'a fixed part in thirds that adds up to 3 is still the tower 2 ^ x + 3');
is(out('x = 2\nforever: x = x ^ x + 6 + 7\nshow x'), 'never settles', 'x ^ x with its fixed part split up (+ 6 + 7) is the same loop');
has(F.text('x = 2\nforever: x = x ^ x + 6 + 7\nwhy x'), 'the last k digits of x ^ x + 13 depend only on', 'x ^ x + 6 + 7: the x ^ x rule reads the split fixed part as 13');
is(out('x = 20\nforever: x = 2 ^ x + x\nshow x'), 'never settles', '2 ^ x + x from 20: the first step is past the cap but still proves growth');
is(out('x = 2\nforever: x = x ^ (x + 1) + 4\nshow x'), 'never settles', 'x ^ (x + 1) + 4 never settles');
is(out('x = 1\nforever: x = 2 ^ x × x + 3\nshow x'), 'never settles', '2 ^ x × x + 3 never settles');
is(out('x = 2\nforever: x = 0 ^ x + x\nshow x'), '2', 'a 0 at the bottom: no growth rule, the plain watch sees it stand still');
// x = (x + 1) ^ x + 9 settles at every depth looked at (300 digits by hand), but no rule here proves the rest
is(out('x = 2\nforever: x = (x + 1) ^ x + 9\nshow x'), "can't see the end", 'every depth standing still is not a proof');
has(F.text('x = 7\nforever: x = x ^ x\nwhy x'), 'take 2, 2, 2, 10, 50, 250', 'x ^ x from 7 is a liar: calm for 4 digits, then wild');
is(out('x = 10\nforever: x = x ^ x\nshow x'), '0', 'x ^ x from 10 settles on exactly 0 (it used to say can\'t see the end; found by certify.py)');
is(out('x = 30\nforever: x = x ^ x\nshow x = 0'), 'yes', 'x ^ x from 30 is 0');
{ // brute force on the 5s and 2s sides: 7 ^ 7 = 823543, and the next one ends in …160007
  is(powmod(823543n, 823543n, 1000000n), 160007n, 'brute force: 823543 ^ 823543 ends in 160007, so the last 3 digits flip 543, 007');
}
is(F.text('count f = 2\nforever: f = f × f\nshow f'), 'forever', 'the climbing count answers without running out the clock');

// ── explorer agent's stress test (Nov 2026): a polynomial with an endless fixed number in it, and a tower plus 10 × x
is(out('x = 6\nforever: x = x ^ 5\ny = 0 − 10\nforever: y = (0 − 7) + 70 × y − 8 × y × y − 3 × x\nshow 20 digits of y'), '…61989826218117194115', 'y = −7 + 70y − 8y² − 3x with x endless settles (digits from a Python brute force)');
has(F.text('x = 6\nforever: x = x ^ 5\ny = 0 − 10\nforever: y = (0 − 7) + 70 × y − 8 × y × y − 3 × x\nwhy y'), 'x is fixed while this loop runs', 'and it says why');
is(out('x = 0 − 1\nforever: x = 3 ^ x − 10 × x\nshow 20 digits of x'), '…14449124018888973193', 'x = 3 ^ x − 10 × x settles (digits from a Python brute force)');
has(F.text('x = 0 − 1\nforever: x = 3 ^ x − 10 × x\nwhy x'), 'ten times two numbers that share k digits share k + 1', 'and it says why');
is(out('x = 0\nforever: x = 3 ^ x − x\nshow x'), 'never settles', 'x = 3 ^ x − x gains no digit, and its last 2 digits go round');

// ── sing: one note per digit, right to left, on A minor pentatonic (the explorer's recipe)
is(out('x = 3\nforever: x = 3 ^ x\nsing 12 digits of x'), '♪ …262464195387', 'sing shows the digits it plays');
is(out('sing 2024'), '♪ 2024', 'a plain whole number sings all its digits');
is(out('x = 2\nforever: x = x × x\nsing x'), '♪ nothing to sing: never settles', 'a loop that never settles has nothing to sing');
is(out('sing 2001 digits of 7'), 'stopped: line 1: I sing at most 2000 digits at a time', 'sing has the same digit cap as show');
is(out('x = yes\nsing x'), 'stopped: line 2: sing needs a number', 'sing needs a number');
{
  const r = F.run('x = 3\nforever: x = 3 ^ x\nsing 360 digits of x');
  const d = r.lines[0].sing.digits;
  is(d.length, 360, 'sing 360 digits gives 360 notes');
  is(d.slice(-12), '262464195387', 'the song ends in the digits of Graham\'s number');
  const f = F.notes('0379');
  is(f.map((x) => Math.round(x)).join(' '), [22, 17, 7, 0].map((st) => Math.round(220 * 2 ** (st / 12))).join(' '), 'notes go right to left: 9, 7, 3, 0 on the scale 0 3 5 7 10 12 15 17 19 22');
  const ev = F.song('0123456789');
  is(ev.filter((e) => e.v === 'bass').length + ':' + ev.filter((e) => e.v === 'bell').length, '3:1', 'a bass every 4th digit, a bell every 10th');
  const w = F.wav(d);
  const txt = (a, b) => String.fromCharCode(...w.slice(a, b));
  is(txt(0, 4) + txt(8, 12) + txt(36, 40), 'RIFFWAVEdata', 'sing makes a real WAV file');
  const dv = new DataView(w.buffer), secs = dv.getUint32(40, true) / 2 / dv.getUint32(24, true);
  is(secs > 57 && secs < 59.5, true, '360 digits make about a minute of sound (' + secs.toFixed(1) + ' s)');
  let peak = 0; for (let i = 44; i < w.length; i += 2) peak = Math.max(peak, Math.abs(dv.getInt16(i, true)));
  is(peak > 25000 && peak < 32768, true, 'the song is loud but never clips');
}

// ── liars/records.txt: the record liars, 2 up to 1000 digits of calm. Check the file is in order, starts with the
// list the README quotes, and that every record up to 40 digits really is calm exactly that long (plain base 10).
{
  const rows = fs.readFileSync(path.join(__dirname, '..', 'liars', 'records.txt'), 'utf8').split('\n')
    .filter((l) => l && !l.startsWith('#')).map((l) => l.split(' ')).map(([d, c]) => [Number(d), BigInt(c)]);
  is(rows.slice(0, 10).map((r) => String(r[1])).join(', '), '2, 7, 57, 182, 1068, 14557, 30982, 265357, 6139557, 8077857', 'the record liars start like the README says');
  is(rows.every((r, i) => i === 0 || (r[0] > rows[i - 1][0] && r[1] > rows[i - 1][1])), true, 'each record is bigger and calm for longer than the one before');
  is(rows[rows.length - 1][0] >= 1000, true, 'the list reaches 1000 digits of calm');
  is(String(rows.find((r) => r[0] === 35)[1]), '38533618339183472936432', 'the README liar is in the list');
  const per = (c, k) => { const m = 10n ** BigInt(k); let x = 0n, i = 0; const seen = new Map(); while (!seen.has(x)) { seen.set(x, i++); x = (x * x + c) % m; } return i - seen.get(x); };
  const calm = (c, most) => { for (let j = 1; j <= most; j++) if (per(c, j) % 5 === 0) return j - 1; return most; };
  const wrong = rows.filter(([d]) => d <= 40).filter(([d, c]) => calm(c, d + 1) !== d).map(([d, c]) => d + ':' + c);
  is(wrong.join(' '), '', 'every record liar up to 40 digits is calm exactly as long as the list says');
  is([1000, 1001, 1002].map((k) => per(rows[rows.length - 1][1], k)).join(', '), '2, 2, 10', 'the liars/README.md check of the 1000-digit liar prints 2, 2, 10');
}

// ── the README's zero-twins claim: two non-zero numbers whose product is exactly 0 and whose sum is exactly 1
is(ex('zero_twins.txt'), '…918212890625\n…081787109376\n0\n1', 'the README zero-twins example prints its two numbers, then 0 and 1');
is(out('x = 5\nforever: x = x × x\ny = 6\nforever: y = y ^ 5\nshow x × y = 0\nshow x = 0\nshow y = 0'), 'yes\nno  (proved)\nno  (proved)', 'the twins multiply to exactly 0, and neither one is 0');
is(BigInt(625) * 9376n, 5860000n, 'the hand check in the README is right');

// ── an outside review (2026-11-19): each line below failed before its fix
// a show before a hunt is not the hunt's show (it used to sort every number as "settles" by the 42)
has(out('show 42\nhunt c from 0 to 0:\n    x = c'), 'a hunt needs a show line inside it', 'hunt: a show before it does not count');
is(out('show 42\nhunt c from 0 to 1:\n    show c = 0\nshow 1'), '42\nhunt c from 0 to 1: tried 2 numbers, 2 kinds of answer\n  yes  1   0\n  no   1   1\n1', 'hunt: a show before it changes nothing');
is(out('hunt c from 0 to 1:\n    hunt d from 0 to 0:\n        show d\n    show c'), 'hunt c from 0 to 1: tried 2 numbers, 1 kind of answer\n  settles  2   0, 1', 'hunt: a hunt inside a hunt keeps the outer show');
{ // in a browser there is no process: a number too big must still say so, not throw "process is not defined"
  const vm = require('vm'), ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'forever.js'), 'utf8'), ctx);
  let got; try { got = ctx.Forever.run('show ' + '('.repeat(20000) + '1' + ')'.repeat(20000)).error; } catch (e) { got = 'threw ' + e.message; }
  is(got, 'that number got too big for this machine', 'browser: too big is an answer, not a crash');
}

// ── the LMArena agent (2026-11-20 duel): x = (x + 1) mod 10007 said "can't see the end" because the watch stopped at
// 4000 steps. A loop whose names are only ever set to (…) mod N can be in so few states that watching longer always
// sees it come round. Each answer is checked against a plain simulation that looks for the first repeat.
{
  const sim = (x0, f) => { const seen = new Map(); let x = x0, i = 0; while (!seen.has(x)) { seen.set(x, i++); x = f(x); } return i - seen.get(x) === 1 ? String(x) : 'never settles'; };
  is(out('x = 0\nforever: x = (x + 1) mod 10007\nshow x'), sim(0n, (x) => (x + 1n) % 10007n), 'a ring of 10007 is seen (it said can\'t see the end)');
  has(F.run('x = 0\nforever: x = (x + 1) mod 10007\nshow x\nwhy x').lines[1].why || out('x = 0\nforever: x = (x + 1) mod 10007\nwhy x'), 'every 10007 steps', 'the ring of 10007 says how long it is');
  is(out('x = 0\nforever: x = (x + 1) mod 99991\nshow x'), 'never settles', 'a ring of 99991');
  is(out('x = 2\nforever: x = (x × x + 1) mod 65537\nshow x'), sim(2n, (x) => (x * x + 1n) % 65537n), 'x × x + 1 mod 65537 against a plain simulation');
  is(out('x = 1\nforever: x = (x × 3) mod 40961\nshow x'), sim(1n, (x) => (x * 3n) % 40961n), 'x × 3 mod 40961 against a plain simulation');
  is(out('x = 7\nforever: x = (x × x) mod 4096\nshow x'), sim(7n, (x) => (x * x) % 4096n), 'squares mod 4096 settle, against a plain simulation');
  // two names, and a flag: still a few states, still seen
  is(out('x = 0   y = 0\nforever: x = (x + 1) mod 4999   y = (y + 2) mod 3\nshow x'), 'never settles', 'two names held in by mod');
  is(out('x = 0   f = no\nforever: x = (x + 1) mod 6007   f = x = 5000\nshow f'), 'never settles', 'a flag that turns on and off with a ring of 6007');
  // too many states to watch: it still says so honestly, never a guess
  is(out('x = 0\nforever: x = (x + 1) mod 1000003\nshow x'), "can't see the end", 'a ring too long to watch stays honest');
  // a loop that isn't held in by mod keeps the old watch
  is(out('x = 196\nforever: x = x + backwards(x)\nshow x'), "can't see the end", '196 still can\'t see the end');
}

// ── the LMArena agent, deep round (2026-11-20): two ifs that both count n. x = x × x + 1 from 3 is even every other
// step, so n goes up forever; the engine read only the last if (never true) and said n is exactly 0. Now it must
// never say a finite number here (forever, or an honest can't see the end).
{
  const twoIfs = (a, b) => out('count n = 0\nx = 3\nforever:\n    x = x × x + 1\n    if x ' + a + ': n = n + 1\n    if x ' + b + ': n = n + 1\nshow n');
  for (const got of [twoIfs('is even', 'ends in 9'), twoIfs('ends in 9', 'is even')]) {
    n++; if (!(got === 'forever' || got === "can't see the end")) { bad++; console.log('FAIL two ifs on one count gave a wrong answer: ' + JSON.stringify(got)); }
  }
  is(out('count n = 0\nx = 3\nforever:\n    x = x × x + 1\n    if x is even: n = n + 1\nshow n'), 'forever', 'one if on a count still works');
}

// ── the LMArena agent, merge-gate pass (2026-11-20): a lamp the loop can only turn OFF came out as yes when the watch saw
// it turn off but never saw the loop come round (x = (x + 1) mod 200003, lamp off at x = 3000; wrong on main too)
{
  const lamp = (at) => out('x = 0\nlamp = yes\nforever:\n    x = (x + 1) mod 200003\n    if x = ' + at + ': lamp = no\nshow lamp');
  is(lamp(3000), 'no  (found at step 3000)', 'a lamp turned off at step 3000 stays off (it said yes)');
  is(lamp(5000), 'no  (found at step 5000)', 'a lamp turned off at step 5000 stays off (it said yes)');
  is(out('x = 0\nlamp = no\nforever:\n    x = (x + 1) mod 200003\n    if x = 3000: lamp = yes\nshow lamp'), 'yes  (found at step 3000)', 'a lamp turned on still says yes');
  // two ifs that set one flag to the SAME value are read together, so this proof is kept
  is(out('x = 0\nlamp = no\nforever:\n    x = x + 1\n    if x × x = 2: lamp = yes\n    if x × x = 3: lamp = yes\nshow lamp'), 'no  (proved)', 'two ifs on one flag, neither ever true: still proved no');
  is(out('x = 0\nlamp = no\nforever:\n    x = x + 1\n    if x × x = 2: lamp = yes\n    if x × x = 4: lamp = yes\nshow lamp'), 'yes  (found at step 2)', 'two ifs on one flag, the second one true');
  n++; { const g = out('x = 0\nlamp = no\nforever:\n    x = x + 1\n    if x × x = 4: lamp = yes\n    if x × x = 2: lamp = no\nshow lamp'); if (g !== 'yes  (found at step 2)' && g !== "can't see the end") { bad++; console.log('FAIL two ifs setting one flag both ways: ' + g); } }
}

// ── the LMArena agent, re-check (2026-11-20): 80 ifs setting one flag walked the same 100,000 digit states 80 times
// (8 s in the CLI, 4 s frozen in the playground). The walk is now done once and reused.
{
  const ifs = Array.from({ length: 80 }, (_, i) => '    if x ends in ' + String(10 * i + 1).padStart(6, '0') + ': lamp = yes').join('\n');
  const before = F.STATS.orbitWalks;
  is(out('x = 0\nlamp = no\nforever:\n    x = x + 10\n' + ifs + '\nshow lamp'), 'no  (proved)', '80 ifs on one flag, none can hold (x ends in 0)');
  const walks = F.STATS.orbitWalks - before;
  n++; if (walks > 5) { bad++; console.log('FAIL 80 ifs on the same digits should share one walk, ran ' + walks); }
  is(out('x = 0\nlamp = no\nforever:\n    x = x + 10\n' + ifs + '\n    if x ends in 000790: lamp = yes\nshow lamp'), 'yes  (found at step 79)', 'the same 80 plus one that does hold (x = 790 at step 79)');
}

// ── CodeQL alerts (2026-11-27): the pages never put text back in as HTML, and the sing test's server stays in docs/
{
  for (const f of ['page.src.html', 'sing.src.html']) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'page', f), 'utf8');
    is(/\.innerHTML\s*=\s*[^;]*\.textContent/.test(src), false, f + ': no text read back in as innerHTML (DOM text reinterpreted as HTML)');
  }
  const sing = fs.readFileSync(path.join(__dirname, 'sing.js'), 'utf8');
  has(sing, "startsWith(docs + path.sep)", 'tests/sing.js serves only files inside docs/ (uncontrolled path)');
}

// #30: a mistyped path gets one plain line, not a Node stack trace
{
  const cp = require('child_process');
  const cli = path.join(__dirname, '..', 'cli.js');
  const missing = path.join(__dirname, 'examples', 'no-such-program.txt');
  const r1 = cp.spawnSync(process.execPath, [cli, missing], { encoding: 'utf8' });
  is(r1.status, 1, 'cli: missing file exits 1');
  is(r1.stdout, '', 'cli: missing file prints nothing on stdout');
  is(r1.stderr, "can't open " + missing + ': no such file\n', 'cli: missing file gets one plain line');
  const folder = path.join(__dirname, '..', 'examples');
  const r2 = cp.spawnSync(process.execPath, [cli, folder], { encoding: 'utf8' });
  is(r2.status, 1, 'cli: folder exits 1');
  is(r2.stdout, '', 'cli: folder prints nothing on stdout');
  is(r2.stderr, folder + ' is a folder: name one program, like examples/graham.txt\n', 'cli: folder gets one plain line');
}

// #34: familiar slips from Python/JavaScript name the thing to write instead
is(out('x = 5\nprint x'), "stopped: line 2: I don't know print. To see a value, write  show x", 'helpful error: print');
is(out('x = 5\nwhile: x = x × 2'), "stopped: line 2: there's no while here. For a loop that runs past forever, write  forever: x = x × 2", 'helpful error: while');
is(out('x := 3\nshow x'), 'stopped: line 1: use = to set a value, not :=', 'helpful error :=');
is(out('x = 3 ** 2\nshow x'), 'stopped: line 1: write powers with ^, like 3 ^ 2', 'helpful error **');
is(out('x = 3 % 2\nshow x'), "stopped: line 1: % isn't a mark here. Write  3 mod 2", 'helpful error %');
// #47 regression: a stopped program keeps its answers on stdout and puts the stop reason on stderr
{
  const cp = require('child_process'), os = require('os');
  const prog = path.join(os.tmpdir(), 'past-forever-cli-stop-' + process.pid + '.txt');
  fs.writeFileSync(prog, 'x = 5\nshow x\nshow y');
  try {
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'cli.js'), prog], { encoding: 'utf8' });
    is(r.status, 1, 'cli: a stopped program exits 1');
    is(r.stdout, '5\n', 'cli: the answered line stays on stdout, the stopped line does not');
    is(r.stderr, 'stopped: line 3: y has no value yet\n', 'cli: the stop reason goes to stderr');
  } finally {
    fs.unlinkSync(prog);
  }
}

// #35: "-" reads the program from a pipe; a mistyped flag stops; --help prints the usage
{
  const cp = require('child_process'), cli = path.join(__dirname, '..', 'cli.js');
  const run = (args, input) => cp.spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', input });
  const piped = run(['-'], 'x = 1 / 7\nshow x\n');
  is(piped.status, 0, 'cli: a piped program exits 0');
  is(piped.stdout, out('x = 1 / 7\nshow x') + '\n', 'cli: "-" reads the program from stdin');
  const pipedWhy = run(['-', '--why'], 'show 1 / 7');
  is(pipedWhy.status, 0, 'cli: "-" works with --why');
  has(pipedWhy.stdout, out('show 1 / 7'), 'cli: "-" with --why still prints the answer');
  const typo = run([path.join(__dirname, '..', 'examples', 'graham.txt'), '--wy']);
  is(typo.status, 1, 'cli: an unknown flag exits 1');
  is(typo.stdout, '', 'cli: an unknown flag runs nothing');
  is(typo.stderr, "I don't know the flag --wy. Try --why, --json, --set name=7 or --wav song.wav\n", 'cli: an unknown flag gets one plain line');
  const help = run(['--help']);
  is(help.status, 0, 'cli: --help exits 0');
  has(help.stdout, 'use: node cli.js program.forever', 'cli: --help prints the usage');
  // installed from npm there is no cli.js to type: the usage names the past-forever command instead
  const os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-npx-'));
  const pkgDir = path.join(tmp, 'node_modules', 'past-forever');
  fs.mkdirSync(pkgDir, { recursive: true });
  for (const f of ['cli.js', 'forever.js']) fs.copyFileSync(path.join(__dirname, '..', f), path.join(pkgDir, f));
  const npmHelp = cp.spawnSync(process.execPath, [path.join(pkgDir, 'cli.js')], { encoding: 'utf8' });
  has(npmHelp.stdout, 'use: past-forever program.forever', 'cli: run from node_modules (npx), the usage names the past-forever command');
  is(npmHelp.stdout.includes('node cli.js'), false, 'cli: run from node_modules, the usage never says node cli.js');
  // a clone that merely sits somewhere under a node_modules folder is still a clone
  const cloneDir = path.join(tmp, 'node_modules', 'stuff', 'my-checkout');
  fs.mkdirSync(cloneDir, { recursive: true });
  for (const f of ['cli.js', 'forever.js']) fs.copyFileSync(path.join(__dirname, '..', f), path.join(cloneDir, f));
  const cloneHelp = cp.spawnSync(process.execPath, [path.join(cloneDir, 'cli.js'), '--help'], { encoding: 'utf8' });
  has(cloneHelp.stdout, 'use: node cli.js program.forever', 'cli: a clone under some node_modules folder still says node cli.js');
  // a clone checked out at node_modules/past-forever itself has a .git folder, so it still says node cli.js
  fs.mkdirSync(path.join(pkgDir, '.git'));
  const gitHelp = cp.spawnSync(process.execPath, [path.join(pkgDir, 'cli.js'), '--help'], { encoding: 'utf8' });
  has(gitHelp.stdout, 'use: node cli.js program.forever', 'cli: a clone at node_modules/past-forever (has .git) still says node cli.js');
  fs.rmSync(tmp, { recursive: true, force: true });
}

// npm package: what `npx past-forever` installs must hold everything cli.js needs, and be publishable
{
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  is(pkg.private, undefined, 'package.json: not marked private, so npm can publish it');
  is(pkg.bin && pkg.bin['past-forever'], 'cli.js', 'package.json: the past-forever command runs cli.js');
  is(fs.readFileSync(path.join(__dirname, '..', 'cli.js'), 'utf8').split('\n')[0], '#!/usr/bin/env node', 'cli.js: starts with a node shebang, so npx can run it');
  const local = fs.readFileSync(path.join(__dirname, '..', 'cli.js'), 'utf8').match(/require\('\.\/[^']+'\)/g) || [];
  for (const r of local) {
    const file = r.slice(11, -2);
    is(pkg.files.some(f => f === file || (f.endsWith('/') && file.startsWith(f))), true, 'package.json: files ships ' + file + ', which cli.js needs');
  }
  is(pkg.files.includes('examples/'), true, 'package.json: files ships the examples');
  is(pkg.repository && pkg.repository.url, 'git+https://github.com/connabyss/past-forever.git', 'package.json: repository matches, which npm provenance checks');
}

// editors/vscode: the VS Code highlighting knows every word the language knows, and .forever files run
{
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'forever.js'), 'utf8');
  const gram = fs.readFileSync(path.join(root, 'editors', 'vscode', 'syntaxes', 'past-forever.tmLanguage.json'), 'utf8');
  const g = JSON.parse(gram);
  const words = JSON.parse(src.match(/const KEYWORDS = new Set\((\[[^\]]*\])\)/)[1].replace(/'/g, '"'));
  const funcs = [...src.match(/const FUNCS = \{([\s\S]*?)\n\};/)[1].matchAll(/^  ([a-z]+):/gm)].map((m) => m[1]);
  is(words.length > 20 && funcs.length >= 4, true, 'editors/vscode: found the keyword and function lists in forever.js');
  // only rules reachable from the top-level patterns count: a rule left out of every include colors nothing
  const all = [], seen = new Set();
  (function reach(rules) { for (const r of rules) {
    if (r.include) { const k = r.include.slice(1); if (!seen.has(k)) { seen.add(k); reach([g.repository[k]]); } continue; }
    if (r.match) all.push(r.match);
    if (r.patterns) reach(r.patterns);
  } })(g.patterns);
  const live = all.join('\n').replace(/\\[bsSwWd]/g, ' ');  // \bforever: drop the escape so the word stands alone
  for (const w of [...words, ...funcs, 'input']) is(new RegExp('\\b' + w + '\\b').test(live), true, 'editors/vscode: the grammar highlights ' + w);
  is(all.every((re) => { try { new RegExp(re, 'u'); return true; } catch (e) { return false; } }), true, 'editors/vscode: every grammar pattern is a valid regex');
  const ext = JSON.parse(fs.readFileSync(path.join(root, 'editors', 'vscode', 'package.json'), 'utf8'));
  is(ext.contributes.languages[0].extensions.join(','), '.forever', 'editors/vscode: the extension claims .forever files');
  const dc = JSON.parse(fs.readFileSync(path.join(root, '.devcontainer', 'devcontainer.json'), 'utf8'));
  is(dc.customizations.vscode.extensions.join(','), ext.publisher + '.' + ext.name, 'devcontainer: Codespaces installs the published extension');
  is(fs.existsSync(path.join(root, dc.customizations.codespaces.openFiles[0])), true, 'devcontainer: the file it opens exists');
  // the playground GIF must open on its finished screen (code + answer), not an empty box: a still preview shows frame 1.
  // GIF layout: 6-byte header, 7-byte screen block, optional color table, other extensions (the loop count),
  // then frame 1's control block (0x21 0xf9) with its delay in hundredths of a second.
  const gif = fs.readFileSync(path.join(root, 'media', 'playground.gif'));
  let gce = 13 + (gif[10] & 0x80 ? 3 << ((gif[10] & 7) + 1) : 0);
  while (gif[gce] === 0x21 && gif[gce + 1] !== 0xf9) { gce += 2; while (gif[gce]) gce += gif[gce] + 1; gce += 1; }
  is(gif[gce] === 0x21 && gif[gce + 1] === 0xf9 && gif.readUInt16LE(gce + 4) * 10 >= 2000, true, 'media/playground.gif: frame 1 is the long hold on the finished screen');
  // on a phone README shows pictures about 358 px wide: the 760 px GIF's text came out at 4 px there (12-11), so phones
  // get their own recording, made at phone width, and README swaps it in
  const phoneGif = fs.readFileSync(path.join(root, 'media', 'playground-phone.gif'));
  is(phoneGif.readUInt16LE(6) <= 360, true, 'media/playground-phone.gif: recorded at phone width, so its text is not shrunk');
  is(/<source media="\(max-width: 700px\)" srcset="[^"]*playground-phone\.gif"><img src="media\/playground\.gif"/.test(fs.readFileSync(path.join(root, 'README.md'), 'utf8')), true, 'README: phones get the phone GIF');
  const heroPhone = fs.readFileSync(path.join(root, 'media', 'hero-phone.gif'));
  is(heroPhone.readUInt16LE(6) <= 360, true, 'media/hero-phone.gif: laid out at phone width, so its text is not shrunk');
  is(/<source media="\(max-width: 700px\)" srcset="[^"]*hero-phone\.gif"><img src="media\/hero\.gif" width="560"/.test(fs.readFileSync(path.join(root, 'README.md'), 'utf8')), true, 'README: phones get the phone hero, and desktop shows it 1:1 (560 wide)');
  // the sign is drawn 1600 wide and shown about 358 wide on a phone: 56 px there is 12 px on the phone
  // the Siege board's own checks (every word 12 px or more on screen, inside, never touching) run here too
  const siegeRun = require('child_process').spawnSync(process.execPath, [path.join(root, 'tests', 'siege.js')], { encoding: 'utf8' });
  is(siegeRun.status, 0, 'tests/siege.js passes: ' + (siegeRun.stderr || '').split('\n').find((l) => /Error/.test(l)));
  const signSrc = fs.readFileSync(path.join(root, 'media', 'sign', 'draw_sign.py'), 'utf8');
  const signSizes = [...signSrc.matchAll(/font\(OSWALD, (\d+)\)/g)].map((m) => +m[1]);
  is(/^SMALL = (\d+)/m.exec(signSrc)[1] >= 56 && signSizes.every((n) => n >= 56), true, 'sign: every word at least 56 px on the 1600 px canvas (12 px on a phone)');
  // the README's first screen leads with the payoff: the loop and its answer come before any badge, picture or sign
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const firstPicture = Math.min(...['[![', '<img', '<p align'].map((t) => readme.indexOf(t)).filter((i) => i >= 0));
  is(readme.indexOf('forever: x = x × x') < firstPicture && readme.indexOf('…918212890625') < firstPicture, true, 'README: the loop and its answer come before any badge or picture');
  // the weekly Findability check (.github/findability.py) looks for these on the README's first screen
  const fa = JSON.parse(fs.readFileSync(path.join(root, '.github', 'findability.json'), 'utf8'));
  is(fa.repo, 'connabyss/past-forever', 'findability: checks this repo');
  is(fa.payoffs.length > 0 && fa.payoffs.every((x) => (x.text ? readme.includes(x.text) : fs.existsSync(path.join(root, x.image)))), true, 'findability: every payoff it looks for is in the README');
  is(ext.contributes.grammars[0].scopeName, g.scopeName, 'editors/vscode: the extension points at the grammar it ships');
  const lc = JSON.parse(fs.readFileSync(path.join(root, 'editors', 'vscode', 'language-configuration.json'), 'utf8'));
  const rules = { increaseIndentPattern: lc.indentationRules.increaseIndentPattern, 'onEnterRules beforeText': lc.onEnterRules[0].beforeText };
  for (const [name, re] of Object.entries(rules)) {  // checked one at a time: VS Code uses each on its own
    const hits = (line) => new RegExp(re).test(line);
    is(['forever:', 'if x is even:  # halve it', 'hunt c from 0 to 99:'].every(hits), true, 'editors/vscode: ' + name + ' indents after a line ending in :');
    is(['show 1 # note:', 'show 1 -- note:', 'forever: x = x × x'].some(hits), false, 'editors/vscode: ' + name + " ignores a : inside a comment or mid-line");
  }
  const os = require('os'), cp = require('child_process');
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pf-')), 'own_square.forever');
  fs.copyFileSync(path.join(root, 'examples', 'own_square.txt'), tmp);
  is(cp.spawnSync(process.execPath, [path.join(root, 'cli.js'), tmp], { encoding: 'utf8' }).stdout.split('\n')[0], '…918212890625', 'cli: a .forever file runs the same as a .txt one');
}

// #48: --json prints one JSON object that a program can read, for answers, errors and sing lines
{
  const cp = require('child_process'), cli = path.join(__dirname, '..', 'cli.js');
  const run = (args, input) => cp.spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', input });
  const parse = (r) => { try { return JSON.parse(r.stdout); } catch (e) { return null; } };
  const ok = run(['-', '--json'], 'x = 5\nforever: x = x × x\nshow x\n');
  const okJ = parse(ok);
  is(ok.status, 0, 'cli --json: a program that finishes exits 0');
  is(okJ !== null, true, 'cli --json: stdout is valid JSON');
  is(okJ && okJ.lines.map((l) => l.text).join('|'), '…918212890625', 'cli --json: the answer is under lines[].text');
  is(okJ && typeof okJ.lines[0].why, 'string', 'cli --json: each line keeps its why');
  is(okJ && okJ.error, null, 'cli --json: error is null when the program finishes');
  is(okJ && Object.keys(okJ).join(','), 'lines,error', 'cli --json: only lines and error go out, not env');
  const bad = run(['-', '--json'], 'x = 5\nforever: x = x × x\nshow x\nshow y\n');
  const badJ = parse(bad);
  is(bad.status, 1, 'cli --json: a program that stops with an error still exits 1');
  is(badJ !== null, true, 'cli --json: stdout is valid JSON when the program stops early');
  is(badJ && badJ.error, 'line 4: y has no value yet', 'cli --json: the error is under error');
  is(badJ && badJ.lines.length, 1, 'cli --json: lines shown before the error are kept');
  is(bad.stderr, '', 'cli --json: the error goes in the JSON, not on stderr');
  const song = parse(run(['-', '--json'], 'x = 1 / 7\nsing 12 digits of x\n'));
  is(song && song.lines[0].sing && song.lines[0].sing.digits, '857142857143', 'cli --json: a sing line keeps its digits under sing.digits');
  is(song && 'sing' in okJ.lines[0], false, 'cli --json: only sing lines carry sing');
  const wav = run([path.join(__dirname, '..', 'examples', 'graham.txt'), '--json', '--wav', 'x.wav']);
  is(wav.status, 1, 'cli --json: --json with --wav is refused');
  is(wav.stdout, '', 'cli --json: --json with --wav runs nothing');
  has(wav.stderr, '--json and --wav do not go together', 'cli --json: --json with --wav gets one plain line');
  has(run(['--help']).stdout, '--json', 'cli: --help names --json');
}

// ── Dependabot auto-merge: minor/patch action updates merge by themselves, major ones wait for a person
{
  const flow = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'dependabot-auto-merge.yml'), 'utf8');
  const deps = fs.readFileSync(path.join(__dirname, '..', '.github', 'dependabot.yml'), 'utf8');
  const pat = new RegExp(flow.match(/\[\[ "\$BRANCH" =~ (\S+) \]\]/)[1]);
  is(pat.test('dependabot/github_actions/actions-dd39455b1f'), true, 'auto-merge: the minor/patch actions group (#65)');
  is(pat.test('dependabot/github_actions/actions-major-9b61906d8b'), false, 'auto-merge: a major update waits for a person');
  is(pat.test('dependabot/github_actions/checkout-7.0.0'), false, 'auto-merge: an ungrouped update waits for a person');
  has(flow, 'gh pr merge --auto --squash', 'auto-merge: it only switches auto-merge on');
  is(/uses:/.test(flow), false, 'auto-merge: it runs no actions and checks out no code');
  has(deps, '\n      actions:', 'auto-merge: dependabot.yml still names the actions group');
  const gate = flow.split('if: >-')[1].split('runs-on:')[0];
  has(gate, "github.event.pull_request.base.ref == 'main'", 'auto-merge: only pull requests into main');
  has(gate, "github.actor == 'dependabot[bot]'", 'auto-merge: only when Dependabot itself pushed last');
  has(flow, 'gh pr merge --auto --squash --match-head-commit "$HEAD_SHA" "$PR_URL"', 'auto-merge: pinned to the commit Dependabot pushed');
  has(flow, 'HEAD_SHA: ${{ github.event.pull_request.head.sha }}', 'auto-merge: the pin comes from the event');
  has(flow, 'types: [opened, synchronize]', 'auto-merge: a reopen is not a push');
  has(flow, 'if [ "$now" != "$HEAD_SHA main" ]; then', 'auto-merge: rechecks head and base before switching it on');
  const stop = flow.split('stop-auto-merge:')[1] || '';
  has(stop, "github.actor != 'dependabot[bot]'", 'auto-merge: a push by someone else switches it back off');
  has(stop, 'gh pr merge --disable-auto "$PR_URL"', 'auto-merge: switching it off uses --disable-auto');
  has(flow, 'group: dependabot-auto-merge-${{ github.event.pull_request.number }}', 'auto-merge: one run per pull request at a time');
  has(flow, '  queue: max\n', 'auto-merge: a waiting stop run is never replaced by a newer pending run');
  // CodeRabbit on bite#286: `if [ "$(gh api ...)" = true ]` hid a failed lookup, so the stop job passed as
  // "already off". Run each job's step with a fake gh whose API calls fail: the job must fail and merge nothing.
  if (process.platform !== 'win32') {
    const cp = require('child_process'), os = require('os');
    const step = (job) => flow.split('\n  ' + job + ':\n')[1].split('\n  stop-auto-merge:\n')[0]
      .split('      - run: |\n')[1].split('\n').map((l) => l.slice(10)).join('\n') + '\n';
    for (const job of ['auto-merge', 'stop-auto-merge']) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-gh-')), log = path.join(dir, 'gh.log');
      fs.writeFileSync(path.join(dir, 'gh'), '#!/bin/sh\necho "$*" >> "$GH_LOG"\n[ "$1" = api ] && exit 1\nexit 0\n', { mode: 0o755 });
      const env = Object.assign({}, process.env, { PATH: dir + path.delimiter + process.env.PATH, GH_LOG: log, HEAD_SHA: 'abc123',
        PR_API: 'https://api.github.com/repos/o/r/pulls/1', PR_URL: 'https://github.com/o/r/pull/1',
        BRANCH: 'dependabot/github_actions/actions-dd39455b1f' });
      const r = cp.spawnSync('bash', ['-c', step(job)], { env, encoding: 'utf8' });
      const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
      is(r.status !== 0, true, 'auto-merge: a failed gh api call fails ' + job);
      is(calls.startsWith('api ') && !calls.includes('pr merge'), true, 'auto-merge: ' + job + ' merges nothing after a failed lookup');
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  has(stop, 'if [ "$state" = "$HEAD_SHA true" ]; then', 'auto-merge: a stop only acts on its own push');
}

// ── translated READMEs (docs/i18n): all linked both ways, and every code block in a translation is, whole, one of
// README.md's code blocks, so changing a command or an answer in the English README fails here until they follow
{
  const root = path.join(__dirname, '..'), dir = path.join(root, 'docs', 'i18n'), link = /\]\(([^)\s]+)\)/g;
  // fenced blocks by the CommonMark rule: opened by N backticks (or tildes), closed by a line of at least N of the
  // same marker and nothing else; a block left open, or an indented opening fence (CommonMark would dedent its
  // body), throws
  const blocks = (t) => {
    const found = []; let fence = null, body = null;
    for (const line of t.split(/\r?\n/)) {
      if (fence === null) { const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line); if (m && !(m[1][0] === '`' && m[2].includes('`'))) { if (line[0] === ' ') throw new Error('an indented code fence: start it at the left edge'); fence = m[1]; body = []; } }
      else if (new RegExp('^ {0,3}' + (fence[0] === '`' ? '`' : '~') + '{' + fence.length + ',}[ \\t]*$').test(line)) { found.push(body.join('\n')); fence = null; }
      else body.push(line);
    }
    if (fence !== null) throw new Error('a code block is never closed');
    return found;
  };
  const links = (t) => [...t.matchAll(link)].map((m) => m[1]);
  const stale = (translation, eng) => { const known = new Set(blocks(eng)); return blocks(translation).filter((b) => !known.has(b)); };
  const eg = '```\nx = 5\nforever: x = x × x\nshow x\n```\n';
  is(stale(eg, eg).length, 0, 'i18n: an unchanged block is not stale');
  is(JSON.stringify(stale('```\nx = 5\nforever: x = x × x\n```\n', eg)), JSON.stringify(['x = 5\nforever: x = x × x']), 'i18n: a shortened block is stale');
  is(stale(eg, eg.replace('show x', 'show x + 1')).length, 1, 'i18n: a block the English README changed is stale');
  is(JSON.stringify(blocks('```\ngood\n```~\nbad\n```\n')), JSON.stringify(['good\n```~\nbad']), 'i18n: a mixed marker line does not close a block');
  is(JSON.stringify(blocks('``````\ngood\n``````\n~~~\na\n~~~~\n')), JSON.stringify(['good', 'a']), 'i18n: long and tilde fences work');
  is(JSON.stringify(blocks('````\nx = 5\n```\nshow 999\n````\n')), JSON.stringify(['x = 5\n```\nshow 999']), 'i18n: a 4-backtick block only closes on 4 or more');
  is(blocks('```node cli.js```\n').length, 0, 'i18n: ```x``` on one line is inline code, not a fence');
  is(blocks('```\n  show x\n```\n')[0] === blocks('```\nshow x\n```\n')[0], false, 'i18n: indentation inside a block counts');
  let threw = false; try { blocks('```\nnever closed\n'); } catch (e) { threw = true; }
  is(threw, true, 'i18n: an unclosed block is an error');
  threw = false; try { blocks('  ```\n  show x\n  ```\n'); } catch (e) { threw = true; }
  is(threw, true, 'i18n: an indented fence is an error, since CommonMark would dedent its body');
  const english = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const codes = fs.readdirSync(dir).filter((f) => /^README\..+\.md$/.test(f)).map((f) => f.slice(7, -3)).sort();
  is(codes.length >= 6, true, 'i18n: at least 6 translated READMEs');
  is([...new Set(links(english).filter((d) => d.includes('i18n')))].sort().join(' '), codes.map((c) => 'docs/i18n/README.' + c + '.md').join(' '), 'i18n: README.md links every translation');
  for (const c of codes) {
    const text = fs.readFileSync(path.join(dir, 'README.' + c + '.md'), 'utf8');
    const want = ['../../README.md'].concat(codes.filter((x) => x !== c).map((x) => 'README.' + x + '.md'));
    is(links(text.split('\n')[2]).sort().join(' '), want.sort().join(' '), 'i18n: README.' + c + '.md links English and all the others');
    is(JSON.stringify(stale(text, english)), '[]', 'i18n: every code block in README.' + c + '.md is one of README.md\'s');
  }
}

// input: numbers from outside (--set), a stand-in when nothing comes in, and a why that names the deciding test
{
  const run = (src, inputs) => F.run(src, { inputs });
  const txt = (src, inputs) => { const r = run(src, inputs); return r.lines.map((l) => l.text).concat(r.error ? ['stopped: ' + r.error] : []).join('|'); };
  is(txt('input fans = 7\nshow fans'), '7', 'input: the stand-in is used when nothing comes in');
  is(txt('input fans = 7\nshow fans', { fans: '41' }), '41', 'input: a given value beats the stand-in');
  is(txt('input fans\nshow fans', { fans: '-3' }), '…999999999997  (this is -3)', 'input: a negative whole number comes in');
  is(txt('input ok\nshow ok', { ok: 'yes' }), 'yes', 'input: yes and no come in');
  is(txt('input fans\nshow fans'), 'stopped: line 1: input fans needs a value from outside, like  --set fans=7, or a stand-in, like  input fans = 7', 'input: no value and no stand-in stops with a plain line');
  is(txt('show 1\ninput fans\nshow fans'), 'stopped: line 2: input fans needs a value from outside, like  --set fans=7, or a stand-in, like  input fans = 7', 'input: a missing value stops before anything prints');
  { const long = 'v'.repeat(500); const w = F.run(long + ' = 3\nok = not ' + long + ' = 3\nwhy ok', {}).lines[0].text; is(w.length < 480 && w.endsWith('…'), true, 'why: a not on a test with a very long name is capped too'); }
  is(txt('x = 3\nrepeat 8: x = x × x\nok = x > 5\nwhy ok'), 'ok: x (a big number) > 5', 'why: a test on a huge number names it instead of writing out every digit');
  is(txt('input fans\nshow fans', { fans: '1/2' }), 'stopped: fans=1/2: an input must be a whole number, yes or no', 'input: only whole numbers, yes or no');
  is(txt('input fans = 1\nshow fans', { fnas: '2' }), 'stopped: you gave fnas, but the program has no  input fnas', 'input: a mistyped name stops before anything runs');
  is(txt('show 1\ninput a = 1\ninput b = 2', { b: 'x' }), 'stopped: b=x: an input must be a whole number, yes or no', 'input: a bad value stops before anything prints');
  is(txt('input = 3\nshow input'), '3', 'input: a program that already used input as a name still runs');
  is(txt('input x = 1\nforever: x = x × x\nshow x', { x: '5' }), '…918212890625', 'input: a given number goes into a forever loop like any other');
  has(F.text('input fans = 7\nwhy fans'), 'used the stand-in written in the program', 'input: why says the stand-in was used');
  has(F.text('input fans\nwhy fans', { inputs: { fans: '41' } }), 'given from outside: fans = 41', 'input: why says where the number came from');
  const judge = fs.readFileSync(path.join(__dirname, '..', 'examples', 'machine_judge.txt'), 'utf8');
  is(txt(judge), 'yes|retire: runs (12) > 0, and moved (0) = 0, and idle (3) > 2', 'why: a yes from an and names every test');
  is(txt(judge, { runs: '12', moved: '4', idle: '0' }), 'no|retire: moved (4) is not 0', 'why: a no from an and names the test that failed');
  is(txt('idle = 1\nif idle > 2: keep = no\nelse: keep = yes\nwhy keep'), 'keep: set because idle (1) is not > 2', 'why: a value set inside an if keeps the reason');
  is(txt('a = 3\nb = a > 1 or a = 0\nwhy b'), 'b: a (3) > 1', 'why: a yes from an or names the test that held');
  is(txt('a = 3\nb = a <= 1\nwhy b'), 'b: a (3) is not ≤ 1', 'why: a no from a comparison says so');
  // review fixes (#77): input stays out of loops, negated tests explain themselves, counts and __proto__ behave
  is(txt('x = 0\ndone = no\nforever:\n    input x = x + 1\n    if x = 3: done = yes\nshow done'), 'stopped: line 4: input goes on a line of its own at the top, not inside forever, repeat, if or hunt', 'input: refused inside forever, so no loop proof can miss it');
  is(txt('if yes: input a = 1'), 'stopped: line 1: input goes on a line of its own at the top, not inside forever, repeat, if or hunt', 'input: refused inside if');
  is(txt('a = 3\nb = a != 3\nwhy b'), 'b: a (3) ≠ 3 is no', 'why: a no from != names the negated test');
  is(txt('a = 3\nb = a != 4\nwhy b'), 'b: a (3) ≠ 4', 'why: a yes from != names it');
  is(txt('a = 3\nb = not (a > 1)\nwhy b'), 'b: a (3) ≤ 1 is no', 'why: not flips the test it explains');
  is(txt('a = 3\nif a != 3: k = 1\nelse: k = 2\nwhy k'), 'k: set because a (3) ≠ 3 is no', 'why: an else branch after != gives the right reason');
  is(txt('count n = 0\ninput n = -1\nshow n'), 'stopped: a count can only be mixed with whole numbers from 0 up', 'input: a count keeps its rules');
  is(txt('input __proto__ = 7\nshow __proto__', Object.assign(Object.create(null), { ['__proto__']: '41' })), '41', 'input: __proto__ is just a name');
  is(F.text('b = 1 < 2\nrepeat 2000: b = b and 1 < 2\nwhy b').length < 500, true, 'why: a why built in a loop stops growing');
  is(F.text('b = (1 < 2) and (2 < 3)\nrepeat 2001: b = not b\nwhy b').length < 500, true, 'why: not, again and again, stays short');
  is(txt('b = (1 < 2) and (2 < 3)\nb = not b\nb = not b\nwhy b'), 'b: 1 < 2, and 2 < 3', 'why: not of a not gives the first reason back');
  is(txt('a = not ((1 < 2) and (2 < 3))\nb = a or (4 < 3)\nc = not b\nwhy c'), 'c: the opposite of: the opposite of: 1 < 2, and 2 < 3, and 4 is not < 3', 'why: a combined why that starts with a not is kept whole');
  is(F.text('b = 1 < 2\nrepeat 2000:\n    if b: b = yes\nwhy b').length < 500, true, 'why: a reason set again and again stays short');
  const cp = require('child_process'), cli = path.join(__dirname, '..', 'cli.js');
  const sh = (args, input) => cp.spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', input });
  const given = sh(['-', '--set', 'fans=41', '--set', 'stars=2'], 'input fans\ninput stars\nshow fans + stars\n');
  is(given.status, 0, 'cli --set: exits 0');
  is(given.stdout, '43\n', 'cli --set: each --set fills its input');
  is(sh(['-', '--set', 'fans'], 'input fans\n').stderr, '--set needs name=value, like  --set fans=41\n', 'cli --set: needs name=value');
  is(sh(['-', '--set', 'a=1', '--set', 'a=2'], 'input a\n').stderr, '--set a is given twice\n', 'cli --set: a name given twice is refused');
  has(sh(['--help']).stdout, '--set', 'cli: --help names --set');
  is(sh(['-', '--set', '__proto__=41'], 'input __proto__ = 7\nshow __proto__\n').stdout, '41\n', 'cli --set: __proto__ is just a name');
  { const wf = path.join(require('os').tmpdir(), 'pf-input-' + process.pid + '.wav'); try { fs.unlinkSync(wf); } catch (e) {}
    const r = sh(['-', '--set', 'typo=1', '--wav', wf], 'x = 1 / 7\nsing x\n');
    is(r.status, 1, 'cli --wav: a refused --set exits 1'); is(fs.existsSync(wf), false, 'cli --wav: a program that stopped writes no song file'); }
  // strict mode is the engine's warning switch (OpenSSF Best Practices: warnings): sloppy-mode slips become errors
  // the first statement after the #! line and leading // comments must be the directive (a commented-out one doesn't count)
  for (const f of ['forever.js', 'cli.js']) is(fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('\n').map(l => l.trim()).find(l => l && !l.startsWith('#!') && !l.startsWith('//')), "'use strict';", f + ' runs in strict mode');

}

console.log(bad ? 'FAILED: ' + bad + ' of ' + n + ' checks' : 'ok: ' + n + ' checks');
process.exit(bad ? 1 : 0);
