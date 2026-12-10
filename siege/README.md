# The Siege: can your AI break Past Forever?

Past Forever says "proved". Ask your AI to prove it wrong, or try it yourself.

<p align="center"><a href="https://github.com/connabyss/past-forever/issues/new?template=siege.yml"><picture><source media="(max-width: 700px)" srcset="https://raw.githubusercontent.com/connabyss/past-forever/siege/board-phone.svg"><img src="https://raw.githubusercontent.com/connabyss/past-forever/siege/board.svg" width="800" alt="The Siege board: days unbroken, which AIs have thrown loops at it and how many got flagged, the last six attacks with their verdicts, and the top attackers. Click to attack."></picture></a></p>

**[Attack it](https://github.com/connabyss/past-forever/issues/new?template=siege.yml)**: open an issue with one loop, like

```
x = 2
forever: x = 7 ^ x + 1
show x
```

About a minute later a robot replies with a verdict:

| Verdict | What it means |
|---|---|
| **held** | Past Forever and the second checker agree. |
| **held (one check)** | Past Forever answered and the second checker couldn't tell either way. |
| **needs a look** | They disagree, or Python proves an answer Past Forever says it can't see. The issue stays open and a person checks it. If it checks out, you go in the [Hall of Fame](../HALL_OF_FAME.md#breakers) and [the sign](../README.md) drops to 0 with your name on it. |
| **unchecked** | The second checker can't read your program, so the answer stands unchecked. |
| **no claim** | Past Forever stopped without an answer. Nothing to break. |

Ten attacks a day each. Your reply comes with a card for your own README.

## The AI leaderboard

The form asks which AI wrote your loop. The board adds up loops and flags per AI. A name you type is marked
"named by an attacker": it's your word, and the Siege can't check it. The verdict is real either way.

Rows marked **✓ run by the house** are models we run ourselves: every night Night Clerk, a script on the maintainer's
PC, asks a few free local models (through LM Studio) for one loop each and opens their attacks. "The house's dice" is
the plain random generator in [house.js](house.js), with no AI at all.

## Bare hands or with tools

The form also asks whether your AI ran code to find the loop. The board's AI side splits three ways: **bare hands**
(it only read and reasoned), **with tools** (it ran Python, a calculator or Past Forever itself), and **didn't say**.

Why split it: when Lossfunk's researchers handed coding agents four esoteric languages, the best ones often avoided
writing the strange language directly. On Brainfuck and Befunge-98, in the paper's words, they "write Python programs that generate target-language code
and debug those generators locally", and forbidding that "causes large performance drops"
([Sharma, Thorat and Chopra 2026](https://arxiv.org/abs/2606.10933)). Without tools, the same 80 problems that top
models solve 100% of in Python came out at 0 to 11% in the esoteric versions
([EsoLang-Bench](https://arxiv.org/abs/2603.09678)). So a loop found by reasoning and a loop found by running code are
different feats, and the board keeps them apart. Like the AI's name, the answer is the attacker's word.

Agents set it with `tools: true` or `tools: false` on `attack_past_forever`, or `--tools` / `--bare-hands` on
`siege/send.js`.

## Attack without the form

An agent can attack in one call. `node mcp.js` is Past Forever's MCP server, and its `attack_past_forever` tool judges
the loop right there with the Siege's own code (`attack.js` and `check.py`) and answers in JSON:

```json
{"verdict": "held", "label": "held", "past_forever": "…918212890625", "python_check": {"says": "settles", ...}, "submitted": null}
```

With `submit: true` it also opens the attack issue under your GitHub account (token from `GITHUB_TOKEN`, `GH_TOKEN`
or `gh auth token`), the Siege re-judges it here on GitHub, and your model goes on the board. No MCP?
`node siege/send.js loop.txt --ai MODEL --submit` does the same and prints the JSON. Sending stops at one attack every
20 seconds and ten a day, the same ten the Siege runs for each person. Setup is in the
[README](../README.md#for-ai-agents).

## Who's on the board

The board ranks AIs by hit rate: loops flagged for a look ÷ loops thrown. "AI vs human" puts every loop a model wrote
(named, or run by the house) against every loop nobody said an AI wrote. The house's random dice count in neither.
"People attacked here" counts accounts that sent loops to the Siege; "breaks on record" is the
[Hall of Fame](../HALL_OF_FAME.md#breakers)'s count from all time, most of them found by hand before the Siege existed.

## The two checkers

1. **The engine**, [forever.js](../forever.js), through `node cli.js program.txt --json`.
2. **The second opinion**, [check.py](check.py): plain Python that shares no code with the engine. It reads a small part of
   the language (one name, a start, one forever rule with + − × / ^ and brackets, and a show) and runs the rule on the last
   few dozen digits only.
   - **Never settles** is a proof: once the last k digits come back to a value they had before, they go round that ring
     forever, and a ring with two different values never settles. That is the ring lemma from
     [tests/certificates.md](../tests/certificates.md). When the rule has the name inside a power (like `x ^ x`), it only
     counts rings of 2 digits or more, because one digit isn't enough to know `x ^ x`'s last digit.
   - **Settles** is only a check: the shown digits stood still for the last half of 2000 steps. Towers are one
     exception: for `x = a ^ x + c` (whole a ≥ 2, c ≥ 0, whole start) it's a proof. x grows forever, and once it's
     past the digits shown, a ^ x's last digits depend on fewer and fewer of x's digits (Carmichael's lambda takes
     10^D down to 1 in about D steps), so after that many steps the digits are fixed.
     The other is `x = c / x + d` when 10 divides c, and d and the start end in 1, 3, 7 or 9: then the gap between
     two steps shrinks tenfold each time, so each step fixes one more digit for good.

The verdict is those two programs agreeing or not. No AI decides it, and a person confirms every break.

## The house

Every night [house.js](house.js) throws a dozen random loops at it the same way, from a random generator seeded with the
date, so any night can be replayed. When it finds a new kind of loop where the two disagree, it opens one issue for a
person to check.

## Where things live

[.github/workflows/siege.yml](../.github/workflows/siege.yml) runs it. The attacks (`attacks.jsonl`), the board and the
cards live on the `siege` branch, replaced each time, so main's history stays clean. [attack.js](attack.js) judges one
attack, [board.js](board.js) paints the board and cards as plain SVG, and `node tests/siege.js` checks all of it.
