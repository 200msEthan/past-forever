"""The Rosetta task scorer ranks fitting tasks above unfitting ones (offline: made-up task rows, no network)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "rosetta"))
import score  # noqa: E402

WORDS = score.load_words()
TASKS = [
    {"title": "Steady squares", "intro": "The 3-digit number 376 has a square that ends with the same digits."},
    {"title": "Modular exponentiation", "intro": "Find the last 40 decimal digits of a^b."},
    {"title": "Twin primes", "intro": "Count the pairs of primes p and p + 2."},
    {"title": "Window creation", "intro": "Display a GUI window. The window need not have any contents."},
    {"title": "Reverse a string", "intro": "Take a string and reverse it."},
    {"title": "Happy numbers", "intro": "Iterate the sum of the squares of the digits.", "solved": ["Trawl"]},
]


def ranked(lang):
    return [title for _, title, _, _ in score.rank(TASKS, lang, WORDS[lang])]


pf, trawl = ranked("Past Forever"), ranked("Trawl")
assert pf[:2] == ["Steady squares", "Modular exponentiation"], pf
assert "Window creation" not in pf and "Reverse a string" not in pf, pf
assert trawl[0] == "Twin primes", trawl
assert "Happy numbers" not in trawl, "a task we already solved must not come back"
assert "Window creation" not in trawl, trawl
assert score.hits("square", "Steady squares") == 0, "whole words only"
print("rosetta score: ok")
