# The Past Forever language

Version 0.2. This page is the definition of Past Forever: what a program means, and how sure we are of each rule.
Two more pages go with it:

- [grammar.ebnf](grammar.ebnf): the formal grammar.
- [CONFORMANCE.md](CONFORMANCE.md): 43 programs with exactly what each must print. The engine runs every one of
  them on every build ([tests/conformance.js](tests/conformance.js)), so a change that breaks one fails CI.

The reference engine is [forever.js](forever.js) (run from the command line by [cli.js](cli.js), in the browser by
the playground). Where this page and the engine disagree, that is a bug in one of them, and it gets reported, not
quietly settled.

## How sure is each rule

Every rule below carries one of three tags:

- **proved**: a short argument is written here or in [HOW_IT_KNOWS.md](HOW_IT_KNOWS.md), using textbook number
  theory. No mathematician has reviewed these and no proof assistant has checked them. A rule marked
  **proved (2nd)** also gets a second opinion: [tests/certify.py](tests/certify.py), a separate checker that shares
  no code with the engine, writes its own proof of every answer in that family that CI throws at it, and fails the
  build if it can't.
- **tested**: checked on every build by the tests ([tests/run.js](tests/run.js), the conformance programs, and the
  robot referee [tests/referee.js](tests/referee.js), which checks thousands of random loops against plain
  arithmetic on their last 30 or more digits). A test is a strong check, not a proof.
- **conjectured**: believed, with the reason given, but neither proved nor fully tested. These are the known edges.

The one promise the whole language is built on: **the engine never prints a number, `never settles` or a
`(proved)` unless one of the rules in section 5 proves it. When no rule fits, it says `can't see the end`.** Each rule
is tagged on its own below. That the rules together never let a wrong `proved` through is **conjectured**: nine
breakers have found real gaps so far ([HALL_OF_FAME.md](HALL_OF_FAME.md#breakers)), each one fixed with a test.

## 1. Reading a program

**Tested.** Conformance P02, P06, P07, P25, P34, P35, P41.

- A program is text, read line by line. A tab counts as 4 spaces. A line with nothing on it but blanks or a comment
  is skipped.
- `#` or `--` starts a comment that runs to the end of the line. So `show 5 --3` shows 5; write `5 - -3` to take
  away minus 3.
- Spaces, tabs and `;` separate tokens and mean nothing else. Statements need nothing between them:
  `x = 1 y = 2` is two statements, because `x = 1` ends where `y = 2` can start.
- Tokens are numbers (`42`, `1_000_000`; underscores are dropped), words, and marks. A word is a letter or `_`
  followed by letters, digits and `_`. The words in the `keyword` rule of the grammar are keywords; any other word is
  a name. Names are case-sensitive.
- Each mark has a plain-keyboard spelling: `×` or `*`, `−` or `-`, `≤` or `<=`, `≥` or `>=`, `≠` or `!=`, and `=` or
  `==`. Both spellings mean the same.
- There are no decimal points (`0.5` is an error that explains why: numbers here grow to the left) and no `%` (an
  error that says to write `mod`). Any other mark the reader doesn't know is an error.
- **Blocks.** The first line sets the program's indent. After a `:` that ends a line, the lines below that are pushed
  in further form the body; the body ends at the first line pushed in less. A line pushed in further than its block
  without a `:` before it is an error, and so is a line pushed in less than the first line.
- After a `:` with more on the same line, the rest of that line is the body (it stops before an `else`).

## 2. Values

**Proved** (that these are well defined) and **tested**. Conformance P03, P04, P20, P23, P39.

Every value is one of these:

| kind | what it is | shown like |
|---|---|---|
| **number** | an ordinary fraction whose bottom has no 2 and no 5 in it, so whole numbers too, minus ones included | `7`, `…999999999997  (this is -3)`, `…666666666667  (this is 1/3)` |
| **endless number** | a 10-adic integer: digits that run off to the left forever, known by its last k digits for every k | `…918212890625` |
| **yes / no** | a truth value | `yes`, `no  (proved)` |
| **count** | an ordinal below forever ^ forever (Cantor's ordinals), in Cantor normal form | `forever × 2 + 3` |
| **never settles** | the answer of a loop proved never to settle | `never settles` |
| **can't see the end** | the answer of a loop no rule could decide | `can't see the end` |

- **Proved:** a fraction a/b whose bottom b has no 2 and no 5 is a 10-adic integer: b leaves a remainder that has an
  inverse modulo 10^k for every k, so a/b has exactly one last-k-digits for every k, and they agree with each other.
  That is why `1 / 3` is `…666666666667` and `…666666666667 × 3` is `1`. A bottom with a 2 or a 5 has no such inverse,
  which is why it can't be divided by.
- Counts are not numbers you can mix freely: a count mixes only with whole numbers from 0 up (section 3).
- `never settles` and `can't see the end` spread: anything worked out from one of them is one of them too (`can't see
  the end` wins when both meet). Only `show`, `why`, `sing` and the end of a hunt can look at them; an `if` that needs
  one is an error (section 8).

## 3. Arithmetic

**Tested**, with the rules marked below **proved**. Conformance P01, P04, P05, P09, P11, P19, P23.

From loosest to tightest: `+ −`, then `× / mod`, then a leading minus, then `^`. All of them read left to right
except `^`, which reads right to left (`2 ^ 3 ^ 2` is `2 ^ 9`). A leading minus is looser than `^`, so `-2 ^ 2` is
`-(2 ^ 2)`.

- **`+ − ×` on numbers** are exact fraction arithmetic. On endless numbers they work digit by digit: the last k
  digits of the answer come from the last k digits of each side. **Proved** (addition and multiplication modulo
  10^k only depend on the last k digits).
- **`/`** works when the answer is a number in the sense of section 2: `21 / 7` is 3, `10 / 5` is 2, and `7 / 21` is
  1/3, but `1 / 2` is an error. An endless number can be divided by a number with no 2 and no 5 in it; dividing by an
  endless number is not built yet (an error). Dividing by zero is an error.
- **`mod`** needs two whole numbers, the right one above 0, and gives the remainder from 0 up: `-17 mod 5` is 3. It
  doesn't take endless numbers.
- **`^`**, the power, by what is on top:
  - a number written right there, from 0 to 64, on top of anything: written out as multiplying (`x ^ 5` is
    `x × x × x × x × x`, and `3 ^ 5` is `3 × 3 × 3 × 3 × 3`), so the size limits below don't apply to it. A
    written number over 64 on top of anything with a name in it is an error (`x ^ 65`, and `(x + 1) ^ 65` too); this looks at how the program is written, so
    `x ^ (64 + 1)` is worked out as a power like any other;
  - any other whole number on top of a number (a written one over 64, or one that is worked out, like
    `(63 + 1)`): the exact power, unless the answer would have more than about 2,500 digits.
    Then, for a whole-number bottom, only its last digits are worked out, and it shows as `(the end of a whole number
    with about N digits)` (**proved**: powers modulo 10^k); for a fraction bottom it is an error (`(1 / 3) ^ 6000`);
  - a minus whole number on top: `b ^ -t` is `1 / b ^ t`, so the bottom must be a whole number with no 2 and no 5 in
    it;
  - a whole number on top of an endless number: repeated multiplying, at most 100,000;
  - an endless number, a fraction or a huge number on top: the bottom must be an ordinary whole number with no 2 and
    no 5 in it (3, 7, 11…), and then the last k digits of `b ^ t` depend only on the last k digits of t (the last 2
    when k = 1). **Proved**: b comes back to 1 after a number of multiplications that divides λ(10^k), and λ(10^k)
    divides 10^k (λ(10) = 4 divides 100). A bottom with a 2 or a 5 works only when the top is known to be bigger
    than any number of digits you could ask for (towers like `x = 2 ^ x`, rule B3).
- **Functions:** `backwards(n)` reverses the digits of n, `digitsum(n)` adds them, `length(n)` counts them, and
  `palindrome(n)` says yes when n reads the same backwards (the same test as `n is a palindrome`). Each needs an
  ordinary whole number from 0 up.
- **Counts:** `+`, `×` and `−` follow ordinal arithmetic: `forever + 1` is bigger than `forever`, but `1 + forever` is
  `forever`; `forever × 2` is `forever + forever`, but `2 × forever` is `forever`. `−` works only when what is taken
  away is an ordinary whole number and it comes off the end (`(forever + 3) − 2` is `forever + 1`). There is no step
  just before forever, so `forever − 1` is an error; a count can't go below 0 (after `count n = 3`, `n − 5` is an error, while `3 − 5` on plain numbers is -2); and a count past
  forever can't be taken away at all, because n + forever is forever for every whole number n, so `forever − forever`
  has no one answer (an error that says so). Counts can't be divided. A small written power works on a count, because it is written out as multiplying
  (`forever ^ 2` is `forever × forever`); any other power of a count, like `forever ^ (1 + 1)`, is an error. **Tested**; the
  ordinal laws themselves are textbook.
- `yes` and `no` are not numbers: adding one is an error.

## 4. Tests: yes or no

**Tested**, with equality of endless numbers **proved**. Conformance P02, P08, P22, P38.

- `=` and `≠`: two numbers are equal when they are the same fraction. A yes/no never equals a number. A count equals
  a whole number only when they are the same ordinal.
- **Equality of endless numbers** gives `yes  (proved)` when the difference works out to exactly 0 by algebra (the
  rule each number obeys once its loop has run forever), and `no  (proved)` when the two differ at some digit, with
  the digit named in `why`. **Proved** (one differing digit is enough; an algebraic 0 is 0). When they agree on their
  last 1,000 digits and there is no algebra to settle it, the answer is `can't see the end`.
- `<  >  ≤  ≥` compare whole numbers, and counts with counts or whole numbers. Endless numbers and fractions have no
  bigger or smaller (an error).
- `x ends in 07` is yes when the last digits of x are the digits as written, so it checks two digits. `is even` and
  `is odd` read the last digit. `is a palindrome` (the `a` is optional) asks whether an ordinary whole number reads
  the same backwards.
- `and`, `or`, `not` take yes or no. When one side is `can't see the end` or `never settles`, the answer is still
  known if the other side decides it (`no and …` is no), and otherwise spreads.

## 5. Statements

**Tested**, and the forever rules each tagged below. Conformance P12 to P32.

- **`name = expression`** sets a name. `count name = expression` makes it a count: from then on every value set to it
  is turned into a count (whole numbers from 0 up only).
- **`show expression`** prints the value (section 6); `show 40 digits of x` asks for 40 last digits (1 to 2,000).
- **`why name`** prints how the value was found: the rule, and for a test the names and values that decided it.
- **`sing expression`** prints the digits as notes, right to left: an ordinary whole number in full, anything else as
  its last 60 digits (or `sing 360 digits of x`). The command line can save the tune as a sound file (`--wav`).
- **`if test: …`** with an optional **`else: …`**, on the same line or on the next line at the same indent. The test
  must give yes or no. A plain value set inside an `if` remembers why the `if` went that way, for `why`.
- **`repeat n: …`** runs the body n times (n a whole number from 0 up, or a finite count). `repeat forever:` is an
  error that points to `forever:`.
- **`input name = 7`** names a number that comes in from outside (the command line's `--set name=41`); the value after
  `=` stands in when none comes. An input takes a whole number, `yes` or `no`. It must be in the top block, never
  inside a body. Every `--set` must match an input, and an input with no stand-in must be given one.
- **`hunt c from 0 to 99: …`** runs the body once for every c (at most 2,000 of them, each from a fresh copy of the
  names), and prints one table that sorts them by the kind of answer the last `show` gave. `ends in 123` after the
  range tries only the numbers ending in those digits.

### The forever loop

`forever: body` runs the body without end. After it, the program carries on, and every name the loop sets holds the
value it has **after forever**:

- for a number, the 10-adic limit: the endless number whose every digit, from some step on, never changes again;
- for a count, the top of its climb (the least ordinal at or above every step);
- for a yes/no, the value it keeps from some step on;
- `never settles` when some digit (or the value itself) provably keeps changing forever;
- `can't see the end` when none of the rules below decides it.

A `show` inside a forever loop prints its first 4 steps, then `… and so on, forever`. A loop that leans on a name that
is `never settles` or `can't see the end` makes everything it sets `can't see the end`.

The engine tries these rules in order and uses the first that fits. Each answer's `why` names the rule it came from.

| | rule | tag |
|---|---|---|
| B5 | **A count that only climbs** (one count remade from itself by `+` and `×` with whole numbers, or `n = n × E`) ends at the top of its climb: `forever`, `forever ^ (a + 1)`, or `can't see the end` for `forever ^ forever`, which the language can't write yet. | **proved** (argument in HOW_IT_KNOWS.md); tested |
| A | **The whole state comes back.** Run the loop and watch every name it changes: 4,000 steps, or up to 200,000 when every changing name is only ever set to `(…) mod N` or to yes/no (then the state must come back within the product of the sizes). If a state repeats, the loop repeats exactly from there: names that stay the same around the repeat settle on that value, the rest `never settles`. | **proved** (2nd for polynomial loops of one or two names) |
| A2 | **Already at rest:** one more step provably leaves every value the same (an endless start that is its own answer). | **proved** |
| B | **Reason about it as arithmetic** (polynomial rules, with fractions, in one or more names): a digit that freezes where the rule pulls nearby numbers together locks one more digit every step, so it settles, and the rational root theorem names an exact fraction when there is one; last digits that go round a ring that never stops mean never settles; a sum whose pieces end in more and more zeros settles; `y = 10 × y + x` with x settling is exactly −x ÷ 9; polynomials that use an endless number settled by an earlier loop. | **proved** (2nd for one- and two-name polynomial loops; the sums, `10 × y + x` and polynomials with an endless number in them: argument only, referee-tested) |
| B2 | **Towers** with the loop's own number on top, like `x = 3 ^ x` (bottom with no 2 or 5): once the last 2 digits stop changing, every step locks one more. | **proved (2nd)** |
| B3 | **Towers on 2, 5, 10 or any whole number from 2 up**, like `x = 2 ^ x` from an ordinary whole number: the tops grow past any number of digits, then the same lock-one-more rule holds. The same with a fixed whole number added, `x = 2 ^ x + 3`. | **proved (2nd)**; with a number added: **proved**, tested, and siege/check.py proves the same digits its own way (Carmichael's lambda) |
| B3b | **`x = x ^ x`** from a whole number of 2 or more: for k ≥ 2, once x is big, the last k digits of x ^ x depend only on the last k digits of x (the last digit needs the last 2: 103 ^ 103 ends in 7 but 113 ^ 113 in 3), so a ring of last digits never settles, and x ending in 0 settles on exactly 0. The same ring rule with a fixed whole number added, `x = x ^ x + 13` (from 1 too, when something is added). | **proved (2nd)**; with a number added: **proved**, tested |
| B3c | **Fractions of the loop's own number**, like `x = 1 / (x + 2)` or `x = 10 / x + 1` (only `+ − × /` and fixed numbers): while it only ever divides by numbers with no 2 or 5 in them, the last k digits come from the last k digits before, so a ring that goes round never settles; and when two values sharing k digits always come out sharing more (`10 / x` gains one), every step locks one more digit, so it settles. | **proved**, tested |
| B3d | **Growing loops with the loop's own number in a power's top**, like `x = 2 ^ x + x` or `x = x ^ (x + 1)` (only `+ × ^` and whole numbers): once one step goes up and no power has 0 at the bottom, every step goes up; it also waits until every top is at least 100 (growth alone doesn't promise that, as in `x = x + 1 ^ (1 + 0 × x)`), and then the last k digits (k ≥ 2) come from the last k digits before, so a ring that goes round never settles. If every depth stands still it says `can't see the end`. | **proved**, tested |
| B4 | **Loops whose `if`s only test their own last digits** (`is even`, `is odd`, `ends in`, mixed with `and`, `or`, `not`): the last few digits must come round, so either they keep going round (never settles, or a flag that never flips) or the tested digits freeze and it is a plain loop again. | **proved** (2nd for one name with one `if` and an `else`) |
| C | **Give up honestly:** every name is `can't see the end`, except a yes/no that the loop can only ever set to one value: once it got there, nothing can turn it back, so it ends there (`yes  (found at step 30)`). | **proved** (the flag); the rest says nothing |

What a `why` says about a ring:

- `And that is proved` after a ring of N endless numbers: **proved** (the slopes around the ring multiply to a number
  ending in 0, or doing the rule N times gives back x as algebra; HOW_IT_KNOWS.md has both arguments).
- `As far as I can see` after a ring: `never settles` is still proved (a ring at any depth is enough), but the ring's
  length past the digits it looked at is **conjectured**: a liar can keep a ring for 46 digits and then go wild.
- `ring of N` in a hunt table means every digit it looked at, 40 deep, came round every N steps. **Conjectured**,
  never proved: c = 5^45 − 2 shows `ring of 2` and goes wild at digit 47.

## 6. How values are shown

**Tested.** Conformance P03, P04, P10, P11, P23, P29, P32.

| value | shown as |
|---|---|
| a whole number from 0 up | all its digits: `1024` (also with `show 3 digits of`) |
| a minus whole number or a fraction | its last 12 digits (or as many as asked), then its plain form: `…666666666667  (this is 1/3)` |
| an endless number | `…` and its last 12 digits (or as many as asked) |
| a power too big to write out | its last digits, then `(the end of a whole number with about N digits)` |
| yes / no | `yes` or `no`, then `(proved)` when a rule proved it, or `(found at step N)` for a flag |
| a count | Cantor normal form, biggest part first: `forever × 2 + 3`, `forever × forever`, `forever^3` |
| never settles / can't see the end | those words |
| a hunt | a head line, then one line per kind of answer: the label, how many, and up to 8 of them |

## 7. Limits of this engine

**Tested.** These belong to the reference engine, not to the language. Another engine may pick other limits, but
when it runs out it must say `can't see the end` (or stop with an error), never guess.

| limit | value |
|---|---|
| steps watched by rule A | 4,000 (up to 200,000 for `mod` and yes/no loops), and at most 1.5 seconds |
| a plain number inside a loop | up to 10^2500; past that, rule A stops watching |
| digits deep for rings and liars | 40 (`DEEP` in forever.js; never made shallower) |
| digits compared for equality of endless numbers | 1,000 |
| `show` / `sing` digits | 1 to 2,000 |
| a power of a name / of an endless number | 64 / 100,000 |
| numbers in one hunt | 2,000, and 15 seconds |
| `repeat` | 15 seconds |

## 8. Errors

**Tested**, word for word. Conformance P33 to P43.

An error stops the program. On the command line, what was shown before it stays shown, the error is one line on
standard error that starts with `stopped: `, and the exit code is 1. Errors found while reading name the line:
`stopped: line 2: this line is pushed in too far`. The wording is part of the language, and says what to write
instead where it can (`I don't know print. To see a value, write  show x`).

## 9. Known edges

- **conjectured:** that the rules never let a wrong `proved` through, taken together. Nine real gaps were found and
  fixed so far; the referee, the second-opinion checker and Copilot's probes ([tests/probes.py](tests/probes.py))
  are the evidence.
- **Known gap:** a ring that only comes back exactly because of what an endless number is, like `y = x − y × x` with
  x = …212890625, says `As far as I can see` instead of proving it.
- A liar that lies for more than 40 digits would look like a ring in a hunt table.

What is old math and what is new is in [HOW_IT_KNOWS.md](HOW_IT_KNOWS.md#honest-notes).
