# Contributing to Past Forever

Thanks for wanting to help. Past Forever is small on purpose, so the best changes are small and careful too.

## Your first PR in 10 minutes

Never opened a pull request before? This is the whole trip, start to finish. You need Node.js 18+ (and Python 3 only if you change the engine or the page).

1. **Pick an issue.** Open the [good first issues](https://github.com/connabyss/past-forever/labels/good%20first%20issue)
   and choose one nobody has claimed. Comment "I'll take this" so nobody else starts it. We'll assign it to you.
   A new example in `examples/` is the gentlest start.
2. **Fork and clone.** Press **Fork** on GitHub, then:
   ```
   git clone https://github.com/YOUR-NAME/past-forever && cd past-forever
   git switch -c my-example
   ```
3. **Make the change.** The issue says which files to touch and what "done" looks like. Try a program with
   `node cli.js yours.txt --why`: every `proved` comes with the rule behind it.
4. **Check it.** `node tests/run.js` should end with 0 failures. Changed `forever.js` or the page? Run
   `python3 page/build.py` (needs Python 3) and commit `docs/index.html` too. Changed the page? Also run
   `node tests/page.js` (setup under [Set up](#set-up)) and look at the phone-sized page yourself.
5. **Push and open the PR.**
   ```
   git add -A && git commit -m "docs(examples): the nine numbers that are their own cube"
   git push -u origin my-example
   ```
   GitHub prints a link to open the pull request. Write `Fixes #123` in it.
6. **What happens next.** CI runs the checks and the robot referee, and a review bot (CodeRabbit) leaves comments
   within a few minutes. Fix what's real or reply saying why not. A maintainer answers within a day, and once
   it's green and the comments are handled, we squash-merge it.

Stuck at any step? Say so on the issue. That's normal, and we'll help you finish.
For a quick Past Forever answer, comment `/pf` followed by your question (say `/pf how do I show 1/7?`): a local
bot that knows the language replies with a small program it actually ran. It can be wrong, so a person still
has the final word. If your pull request changes `examples/*.txt`, the same bot runs them and lists what they print.

## Ways to help

- **Break it.** This helps most. Open a [Break it issue](https://github.com/connabyss/past-forever/issues/new?template=break-it.yml)
  if you find a wrong answer (it says `proved` and is wrong), a loop it can't see the end of but you can, the
  10,000-digit liar, or a proof (or break) of the four magnets. Your name goes in the Hall of Fame (HALL_OF_FAME.md).
- **Find something.** A new, checkable result found with Past Forever goes under Finds in the Hall of Fame. Bring a
  check that doesn't use Past Forever and say what you searched for prior art.
- **Fixes.** A crash, a confusing message, a playground bug, something broken on a phone.
- **A new rule** that turns a `can't see the end` into a real answer. Please open an issue first so we can talk
  about it before you build it.

## Set up

You need Node.js 18 or newer. There are no dependencies. Python 3 is only for rebuilding the playground.

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node tests/run.js           # ok: N checks, about 15 seconds
node tests/referee.js 3000  # the robot referee, about 5 minutes
python3 page/build.py       # rebuild the playground: docs/index.html
```

CI runs all three on every pull request, and it fails if `docs/index.html` is out of date.

`node tests/page.js` clicks through the playground on a phone-sized screen. It needs Playwright
(`npm ci && npx playwright install chromium`, which installs the pinned version without touching package.json;
Playwright needs Node.js 20 or newer).
CI runs it too, but run it yourself when you change the page so you see the result first.

## Where things are

| | |
|---|---|
| `forever.js` | the whole language: reading a program, running it, and the rules that prove answers |
| `cli.js` | `node cli.js program.forever --why` |
| `page/page.src.html` | the playground's source. `page/build.py` puts it and `forever.js` into `docs/index.html` |
| `docs/` | what GitHub Pages serves. Never edit `docs/index.html` by hand |
| `examples/` | example programs |
| `tests/run.js` | the main checks |
| `tests/referee.js` | random loops, every answer checked against plain arithmetic |
| `tests/page.js` | the playground, clicked through in a browser |

## The rules that keep it honest

- **`proved` means a rule in `forever.js` proved it.** Never print `proved`, `settles` or `never settles` on a
  guess. When no rule fits, the answer is `can't see the end`.
- **Every answer can say how it knows.** A new rule needs a `why` line in plain words.
- **The referee is the judge.** If it finds a wrong answer, the rule is wrong. Never change its seed, lower its
  number of loops or skip a case to make it pass.
- **A fix comes with a check in `tests/run.js` that fails without it.**
- **Old outputs stay the same.** The example programs at the top of `tests/run.js` must print exactly what they
  print now. If an answer has to change, say why in the pull request.

## Pull requests

- One change per pull request. A short title in the [Conventional Commit](https://www.conventionalcommits.org/)
  style, like `fix(engine): see the ring when the loop starts on its answer`.
- Say what was wrong, what you changed and how you checked it.
- Changed the engine or the page? Run `python3 page/build.py` and commit `docs/index.html` with it.
- Changed how the playground looks? A phone screenshot helps.
- AI helped? Welcome. Add an `Assisted-by: <tool>` line to the commit or the pull request, and make sure you've
  read and run the change yourself. Coding agents: read [AGENTS.md](AGENTS.md) too.
