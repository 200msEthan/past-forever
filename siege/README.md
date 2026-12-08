# The Siege

Past Forever says "proved". Prove it wrong.

<p align="center"><a href="https://github.com/connabyss/past-forever/issues/new?template=siege.yml"><picture><source media="(max-width: 700px)" srcset="https://raw.githubusercontent.com/connabyss/past-forever/siege/board-phone.svg"><img src="https://raw.githubusercontent.com/connabyss/past-forever/siege/board.svg" width="800" alt="The Siege board: days unbroken, attacks, attackers, the last six attacks with their verdicts, and the top attackers. Click to attack."></picture></a></p>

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

## The two checkers

1. **The engine**, [forever.js](../forever.js), through `node cli.js program.txt --json`.
2. **The second opinion**, [check.py](check.py): plain Python that shares no code with the engine. It reads a small part of
   the language (one name, a start, one forever rule with + − × / ^ and brackets, and a show) and runs the rule on the last
   few dozen digits only.
   - **Never settles** is a proof: once the last k digits come back to a value they had before, they go round that ring
     forever, and a ring with two different values never settles. That is the ring lemma from
     [tests/certificates.md](../tests/certificates.md). When the rule has the name inside a power (like `x ^ x`), it only
     counts rings of 2 digits or more, because one digit isn't enough to know `x ^ x`'s last digit.
   - **Settles** is only a check: the shown digits stood still for the last half of 2000 steps.

The verdict is those two programs agreeing or not. No AI decides it, and a person confirms every break.

## The house

Every night [house.js](house.js) throws a dozen random loops at it the same way, from a random generator seeded with the
date, so any night can be replayed. When it finds a new kind of loop where the two disagree, it opens one issue for a
person to check.

## Where things live

[.github/workflows/siege.yml](../.github/workflows/siege.yml) runs it. The attacks (`attacks.jsonl`), the board and the
cards live on the `siege` branch, replaced each time, so main's history stays clean. [attack.js](attack.js) judges one
attack, [board.js](board.js) paints the board and cards as plain SVG, and `node tests/siege.js` checks all of it.
