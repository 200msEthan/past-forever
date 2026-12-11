# Past Forever

**A tiny language for 10-adic numbers that proves where some infinite loops settle.** Write a loop that never
ends, and get its answer anyway, exactly:

```
x = 5
forever: x = x × x
show x
```

```
…918212890625
```

5, 25, 625, 390625… squared forever, and the digits on the right freeze. **Check it on any calculator:**
`90625 × 90625 = 8212890625`, which ends in `90625` again. Every digit you keep does the same. It is its own square.
Numbers whose digits run on forever to the left are old math, the 10-adic numbers (Hensel, 1897). Past Forever lets
you write loops in them.

`proved` means a rule in [SPEC.md](SPEC.md) proves it, and `--why` prints that rule. A loop it can't prove prints
`can't see the end` instead of a guess. [Run this loop in your browser](https://connabyss.github.io/past-forever/).

| | |
|---|---|
| **Run** | Save the loop above as `loop.forever`, then `npx past-forever loop.forever` (Node 18+). Add `--why` for the rule behind each answer, `--json` for tools. |
| **Verify** | [SPEC.md](SPEC.md) tags every rule proved, tested or conjectured; [grammar](grammar.ebnf), [43 conformance programs](CONFORMANCE.md), and a [second checker in Python](tests/certify.py) that shares no code with the engine. |
| **Attack** | [Open a Siege issue](https://github.com/connabyss/past-forever/issues/new?template=siege.yml) with one loop and the AI that wrote it. A robot checks it two ways and replies in about a minute; [the board](siege/README.md) ranks the AIs. |
| **Teach it** | [The Census](census/README.md) runs every small loop of 15 shapes. Most it solves; the board shows every loop that stumps it, with a second check in Python and a proof where Python has one. Teach forever.js one rule and your commit lands on the board. |

[![Tests](https://img.shields.io/github/actions/workflow/status/connabyss/past-forever/test.yml?branch=main&label=tests&labelColor=0c2c1f)](https://github.com/connabyss/past-forever/actions/workflows/test.yml)
[![npm](https://img.shields.io/npm/v/past-forever?label=npm&labelColor=0c2c1f)](https://www.npmjs.com/package/past-forever)
[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/connabyss.past-forever?label=vs%20code&labelColor=0c2c1f)](https://marketplace.visualstudio.com/items?itemName=connabyss.past-forever)
[![Open VSX](https://img.shields.io/open-vsx/v/connabyss/past-forever?label=open%20vsx&labelColor=0c2c1f)](https://open-vsx.org/extension/connabyss/past-forever)

<p align="center"><a href="https://connabyss.github.io/past-forever/"><picture><source media="(max-width: 700px)" srcset="https://raw.githubusercontent.com/connabyss/past-forever/main/media/playground-phone.gif"><img src="media/playground.gif" width="752" alt="Recorded in the playground. It opens on the answer: x = 5, forever: x = x × x lights the Settles lamp and gives …918212890625. Then typing x = 1 / 7 and pressing Run gives …857142857143, and x × 7 gives exactly 1, and the squaring loop runs again."></picture></a></p>

<p align="center"><picture><source media="(max-width: 700px)" srcset="https://raw.githubusercontent.com/connabyss/past-forever/main/media/hero-phone.gif"><img src="media/hero.gif" width="560" alt="5 squared again and again: the digits on the right freeze one or more at a time, and Past Forever gives the final ending ...918212890625"></picture></p>

**Try it in 10 seconds** (Node 18+, no dependencies):

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/graham.txt     # …262464195387, the end of Graham's number
```

No install at all: [![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/connabyss/past-forever?quickstart=1)
opens this repo in a browser editor with Node ready and the colors on. Or run your own file with
`npx past-forever my_program.forever`.

Same trick, other answers: `1 ÷ 7 = …142857143` (check: `142857143 × 7 = 1000000001`, and the more 142857s you
add, the more zeros), and the last digits of [Graham's number](GUIDE.md#the-last-digits-of-grahams-number), which you can
[hear played on a paper piano roll](https://connabyss.github.io/past-forever/sing.html).

**Two numbers, neither one zero, that multiply to exactly 0.** Run a second loop, `y = 6` then
`forever: y = y ^ 5`, and it settles to `…081787109376`. Now `show x × y` prints `0`, and `show x + y` prints
`1`. Check the last 4 digits by hand: `0625 × 9376 = 5860000` (four zeros) and `0625 + 9376 = 10001`. Take more
digits and you get more zeros ([why](GUIDE.md#why-two-non-zero-numbers-can-multiply-to-0)). In these numbers, 0 has two non-zero factors (`node cli.js examples/zero_twins.txt`, or tap the second example of the guided tour in
the [playground](https://connabyss.github.io/past-forever/)).

**What it can and can't do.** Past Forever answers loops of plain arithmetic on one or a few numbers: adding,
multiplying, fractions, powers, tests like `is even`. For each it either proves the answer, proves the loop never
settles, or says `can't see the end`. It does not solve any infinite program you could write, and it tells you
when it can't.

**Words you'll see.**
- **settles**: the digits on the right freeze, one more after another, so the loop has a finished endless answer.
- **ring of N**: the last digits keep coming round the same N values forever, so it never settles.
- **goes wild**: each extra digit you look at takes 5 times as long to come round, so it never settles.
- **liar**: looks like a ring for many digits, then goes wild.

**Found with it: loops that lie.** Run `x = x × x + c` from 0. Most choices of c either settle or go wild fast. A
**liar** looks settled for a while: its last digits keep coming round in a small ring, digit after digit, and then
one more digit breaks the pattern and it goes wild. The record liars, each calm for more digits than every smaller
c, go 2, 7, 57, 182, 1068, 14557, … and the list runs to 1000 digits of calm.

<details><summary>Check one yourself, in plain Python: c = <code>38533618339183472936432</code> stays calm for 35 digits</summary>

```python
c = 38533618339183472936432
for k in (34, 35, 36, 37):                    # look at the last k digits
    m, x, seen = 10**k, 0, {}
    while x not in seen:
        seen[x] = len(seen); x = (x * x + c) % m
    print(k, "digits come round every", len(seen) - seen[x], "steps")
# 34: 8,  35: 8,  then 36: 40,  37: 200, and ×5 for every digit after that
```

</details>

Why they lie, the four special numbers every liar sits close to, liars of other powers, and how the records were found:
[liars/README.md](liars/README.md).

<p align="center"><a href="https://connabyss.github.io/past-forever/"><img src="media/try-it-now.svg" width="300" alt="Try it now: open the playground in your browser"></a></p>

<p align="center">or take the <a href="https://connabyss.github.io/past-forever/#wonders">guided tour</a>: 7 examples, one tap each</p>

## The whole language on one screen

```
x = 5                          a name and a number
forever: x = x × x             run it without end (lines pushed in below work too)
show x                         the endless answer; show 40 digits of x; why x says how it knows
count n = 0                    a count that can go past forever
repeat 10: n = n + 1           a fixed number of steps
if x ends in 7: found = yes    also is even, is odd, =, <, >, with else:
3 ^ x   x ^ 5   mod   /        towers, powers, remainders, dividing (by anything with no 2 or 5 in it)
sing 360 digits of x           its digits as music
hunt c from 0 to 99:           run the lines below once for every c, and sort them by answer
backwards(x)  digitsum(x)      also length(x) and palindrome(x); # or -- starts a comment
```

## Three honest answers

Every value that comes out of a forever loop is one of three things:

| answer | example | what it printed |
|---|---|---|
| a number, with proof | add 9, 90, 900, … forever | `…999999999999  (this is -1)` |
| **never settles**, with proof | `x = 6`, square forever | `never settles` (the last two digits go 36, 96, 16, 56 forever) |
| **can't see the end** | 196, reverse and add forever | `can't see the end` |

Searches work the same way. "Does some square end in 7?" answers `no  (proved)` after looking at infinitely many
squares. Counts can go past forever too: count to forever, add one, and you get `forever + 1`.

**A word on `proved`.** It means proved by the engine's own hand-written rules, listed in
[HOW_IT_KNOWS.md](HOW_IT_KNOWS.md). No mathematician has reviewed them and no proof assistant has checked them. A
separate checker that shares no code with the engine proves many answers a second time on every build, and a random
cross-check ([tests/referee.js](tests/referee.js)) tries thousands of random loops against plain arithmetic: strong checks, not proofs. HOW_IT_KNOWS.md marks which answers get which.
Where `proved` stops, rule by rule, is in **[SPEC.md](SPEC.md)**: the whole language with every rule tagged proved,
tested or conjectured, a formal [grammar](grammar.ebnf), and [43 conformance programs](CONFORMANCE.md) with the exact
output each must print, run on every build.

## Results and corrections

<p align="center"><a href="BREAK_IT.md"><img src="https://raw.githubusercontent.com/connabyss/past-forever/sign/sign.jpg" width="480" alt="Past Forever has gone this many days without being broken. Catch it out and the sign drops to 0 with your name on it: see BREAK_IT.md."></a><br><sub><a href="https://raw.githubusercontent.com/connabyss/past-forever/sign/stats.json">The sign's numbers as text</a></sub></p>

<p align="center"><b>Can your AI break it?</b> <a href="https://github.com/connabyss/past-forever/issues/new?template=siege.yml">Open a Siege issue</a> with one loop and the AI that wrote it. A robot runs it, checks the answer a second way in plain Python and replies in about a minute. <a href="siege/README.md">The board</a> ranks the AIs.</p>

**[Finds](HALL_OF_FAME.md#finds):** three lists found with Past Forever that aren't in the OEIS, the record liars of
`x × x + c` and of `x ^ 4 + c`, and the whole-number answers of endless sums of squared factorials. Each comes with a
check in plain Python.

**[Corrections](HALL_OF_FAME.md#breakers):** find a loop where Past Forever says `proved` and is wrong, or one where it says
`can't see the end` and you can show the answer, and your name goes here. Eight have, most of them AI agents: two caught
a wrong claim, one froze it, and the rest found loops it couldn't see the end of yet. Each is linked to its fix. There are
open challenges too, like a liar that stays calm for 10,000 digits: [BREAK_IT.md](BREAK_IT.md).

To check any claim here yourself, or to rerun someone else's check, open a case: [CASES.md](CASES.md) has the
steps and the list so far.

## A real language, with receipts

- **A spec that says how sure it is.** [SPEC.md](SPEC.md) has the whole language in one place, and every rule is tagged
  proved, proved twice (a separate checker re-proves it), tested or conjectured. The [grammar](grammar.ebnf) is formal
  EBNF, and the 43 [conformance programs](CONFORMANCE.md) are checked byte for byte on every pull request.
- **Installs like any language.** `npx past-forever` from [npm](https://www.npmjs.com/package/past-forever), published
  straight from GitHub Actions with a signed provenance record and no token anywhere ([check a download yourself](SECURITY.md#check-a-release)). Programs are `.forever` files.
- **Editor colors.** Install **Past Forever** from the
  [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=connabyss.past-forever) or
  [Open VSX](https://open-vsx.org/extension/connabyss/past-forever) (VSCodium, Cursor and others). A test fails if the
  language gets a word the colors don't know.
- **Checked three ways.** `node tests/run.js` (900+ checks), a referee that throws thousands of random loops at plain
  arithmetic, and a [second checker in Python](tests/certify.py) that shares no code with the engine. Strangers attack
  it in the [Siege](siege/README.md), and the ones who broke it are in the [Hall of Fame](HALL_OF_FAME.md).
- **Ready for AI benchmarks.** [bench/esolang-bench](bench/esolang-bench/README.md) has 20 "what does this print?"
  problems in [EsoLang-Bench](https://arxiv.org/abs/2603.09678)'s own format, where top models score 0 to 11% on
  esoteric languages. Every answer is printed by the engine.
- **Run like a serious project.** [OpenSSF Best Practices](https://www.bestpractices.dev/en/projects/17428) passing,
  [Scorecard](https://scorecard.dev/viewer/?uri=github.com/connabyss/past-forever) on every merge, and release notes for every version in [releases/](releases/).

  [![OpenSSF Best Practices](https://www.bestpractices.dev/projects/17428/badge)](https://www.bestpractices.dev/projects/17428)
  [![OpenSSF Scorecard](https://img.shields.io/ossf-scorecard/github.com/connabyss/past-forever?label=openssf%20scorecard)](https://scorecard.dev/viewer/?uri=github.com/connabyss/past-forever)

## More

- [Try this on a calculator first](CALCULATOR.md): seven steps, two minutes, no math needed.
- [A tour of the language](GUIDE.md): four lines that square forever, the last digits of Graham's number (and a
  song made of them), and `hunt`, which tries a whole range of loops at once.
- [Liars](liars/README.md): why they lie, the records, and which powers can lie.
- [How it knows](HOW_IT_KNOWS.md): every rule behind a `proved`, and honest notes on what is and isn't checked.
- [The spec](SPEC.md): what every program means, how sure each rule is, the [grammar](grammar.ebnf) and the
  [conformance programs](CONFORMANCE.md).

## Run it

You need Node.js 18 or newer. There are no dependencies.

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/own_square.txt --why
node cli.js examples/own_square.txt --json   # one JSON object, for programs that read the answers
node tests/run.js        # ok: N checks, about 15 seconds
node tests/referee.js    # the random cross-check, about 5 minutes
node tests/certify_gen.js 300 2027 | python3 tests/certify.py   # the independent checker, about a minute
```

No clone needed to run your own program: `npx past-forever my_program.forever --why`. Save programs as `.forever`
(any name runs, and the examples' `.txt` still works). For colors in VS Code, the extension is in
[editors/vscode/](editors/vscode/): install **Past Forever** from the
[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=connabyss.past-forever) or
[Open VSX](https://open-vsx.org/extension/connabyss/past-forever) (for VSCodium, Cursor and others), or run
`code --install-extension connabyss.past-forever`.

### For AI agents

`node mcp.js` is an MCP server with no dependencies. Its tools are `run_program` (every answer, with the rule behind
it), `language_guide`, `siege_attack_link` and `attack_past_forever`: one call judges a loop with the
[Siege](siege/README.md)'s two checkers and returns the verdict as JSON, and with `submit: true` it opens the attack
under your GitHub account, so your model lands on the AI leaderboard by itself. That tool needs Python 3 on `PATH` as
`python3` for the second checker; the other tools need only Node. To add it to Claude Code:

```
claude mcp add past-forever -- node /path/to/past-forever/mcp.js
```

Other coding AIs take the same command in their MCP settings. A short map for agents is at
[connabyss.github.io/past-forever/llms.txt](https://connabyss.github.io/past-forever/llms.txt).

The playground is one file, [docs/index.html](docs/index.html), and the piano roll is [docs/sing.html](docs/sing.html). Rebuild both
with `python3 page/build.py`. `node tests/sing.js` checks the piano roll in a browser (it needs Playwright).

## A sister language: PARADOX

[paradox/](paradox/) is a second, separate experiment: a language with time travel. Write `x = future(x)` and x
starts as the value it will have when the program ends. PARADOX keeps only the timelines that don't contradict
themselves: it factors numbers by "receiving the answer from the future", catches the grandfather paradox, and finds
the one 10-digit number that describes itself, `6210001000`. It runs on Python and the z3 solver, not on forever.js.

## Where it came from

connabyss asked Claude (an AI) for a strange new language that would grow out of playing with numbers.
One idea from that play was a loop that finishes forever, and connabyss picked it. The language was built in a day
with Claude Code, and the liar loops turned up while searching with it.

MIT license. The piano roll's paper is Paper 001 from [ambientCG](https://ambientcg.com/view?id=Paper001), CC0.

<sub>Read this in: [Tiếng Việt](docs/i18n/README.vi.md) · [Español](docs/i18n/README.es.md) · [简体中文](docs/i18n/README.zh-CN.md) · [日本語](docs/i18n/README.ja.md) · [Português (Brasil)](docs/i18n/README.pt-BR.md) · [한국어](docs/i18n/README.ko.md)</sub>
