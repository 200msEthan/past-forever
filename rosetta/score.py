"""Rank Rosetta Code tasks by how well each of our languages fits them.

    python rosetta/score.py tasks.json [--top 40]

A task scores the weight of every word in keywords.json it contains: 3x when the word is in the title, and up to 2x
for the intro. Minus words count the same way against it. This only picks which tasks to look at: a person still
reads each one and writes a solution only where the language is genuinely good at it (rosetta/README.md).
"""

import argparse
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load_words():
    data = json.loads((HERE / "keywords.json").read_text(encoding="utf-8"))
    return {lang: table for lang, table in data.items() if not lang.startswith("_")}


def hits(word, text):
    return len(re.findall(r"(?<![\w-])" + re.escape(word) + r"(?![\w-])", text, flags=re.IGNORECASE))


def score(task, table):
    """(score, words that matched) for one task and one language's table."""
    title, intro = task["title"], task.get("intro", "")
    total, seen = 0, []
    for sign, words in ((1, table["plus"]), (-1, table["minus"])):
        for word, weight in words.items():
            n = 3 * min(hits(word, title), 1) + min(hits(word, intro), 2)
            if n:
                total += sign * weight * n
                seen.append(("+" if sign > 0 else "-") + word)
    return total, seen


def rank(tasks, lang, table):
    rows = []
    for task in tasks:
        if lang in task.get("solved", []):
            continue
        s, seen = score(task, table)
        if s > 0:
            rows.append((s, task["title"], task.get("draft", False), seen))
    rows.sort(key=lambda r: (-r[0], r[1]))
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("tasks")
    ap.add_argument("--top", type=int, default=40)
    args = ap.parse_args()
    tasks = json.loads(Path(args.tasks).read_text(encoding="utf-8"))
    for lang, table in load_words().items():
        print(f"## {lang}\n")
        for s, title, draft, seen in rank(tasks, lang, table)[: args.top]:
            print(f"{s:4d}  {title}{'  (draft)' if draft else ''}   [{' '.join(seen)}]")
        print()


if __name__ == "__main__":
    main()
