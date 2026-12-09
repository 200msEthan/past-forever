# Rosetta Code

[Rosetta Code](https://rosettacode.org/wiki/Category:Past_Forever) shows the same task solved in hundreds of
languages. This folder finds the tasks Past Forever and [Trawl](https://github.com/connabyss/trawl) are genuinely
good at, and keeps Past Forever's solutions honest.

| file | what it does |
|---|---|
| `fetch.py` | pulls every task (title + plain-text intro) from the MediaWiki API, politely, into one JSON file |
| `keywords.json` | the words that make a task a good fit (plus) or a bad fit (minus) for each language |
| `score.py` | ranks the tasks for each language from that file |
| `CANDIDATES.md` | the ranked list from the last pull, with what was done about each task and why |
| `solutions/` | Past Forever's solutions: `<task>.forever`, `<task>.md` (a line for the wiki), `<task>.py` (an independent answer in plain Python) |
| `check.py` | runs every solution through the real engine and checks it against its Python answer |

```
python rosetta/check.py                # every solution: engine output == plain-Python output, exactly
python rosetta/check.py --wiki out     # the same, and paste-ready wiki text for each one in out/
python rosetta/fetch.py tasks.json     # needs a network Rosetta Code lets in (see below)
python rosetta/score.py tasks.json --top 40
```

CI runs `check.py` on every pull request, so a change to the engine that changes a posted answer fails the build
before the wiki goes stale.

**Picking tasks.** The score only says where to look. A solution goes in only when the language is genuinely good at
the task: Past Forever for digits on the right, powers too big to write down, and loops that run forever. No strings,
no forced answers. Tasks about p-adic numbers need a prime base, and Past Forever is base 10, so they're skipped.

**Network.** Rosetta Code turns away GitHub's runners and some cloud machines (HTTP 403), so `fetch.py` doesn't run
in CI. The 2026-12-09 list was pulled with the same API calls from a browser on a home connection.

**Posting.** Nothing here posts to Rosetta Code. A person pastes the text from `--wiki` and solves the site's captcha.
