"""Pull every Rosetta Code task (title + plain-text intro) into one JSON file.

Uses the public MediaWiki API, politely: one request at a time, a pause between them, maxlag set, and a User-Agent
that says who we are. No login, no key. Run it where rosettacode.org is reachable (GitHub Actions, your PC):

    python rosetta/fetch.py out/tasks.json

The file lists each task once: {"title", "draft", "intro", "solved": [languages of ours already on the page]}.
"""

import json
import sys
import time
import urllib.parse
import urllib.request

API = "https://rosettacode.org/w/api.php"
AGENT = "rosetta-finder/1.0 (https://github.com/connabyss/past-forever/tree/main/rosetta)"
OURS = {"Past Forever": "Past_Forever", "Trawl": "Trawl"}
PAUSE = 1.0


def call(params):
    params = {**params, "format": "json", "formatversion": "2", "maxlag": "5"}
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(6):
        req = urllib.request.Request(url, headers={"User-Agent": AGENT})
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.load(resp)
        except OSError as err:  # network hiccup: back off and retry
            wait = 5 * (attempt + 1)
            print(f"retry in {wait}s: {err}", file=sys.stderr)
            time.sleep(wait)
            continue
        if data.get("error", {}).get("code") == "maxlag":
            time.sleep(10)
            continue
        if "error" in data:
            raise SystemExit(f"API error: {data['error']}")
        time.sleep(PAUSE)
        return data
    raise SystemExit("gave up after 6 tries: " + url)


def members(category):
    """Every page title in a category (main namespace only)."""
    titles, cont = [], {}
    while True:
        data = call({"action": "query", "list": "categorymembers", "cmtitle": "Category:" + category,
                     "cmnamespace": "0", "cmlimit": "500", **cont})
        titles += [m["title"] for m in data["query"]["categorymembers"]]
        if "continue" not in data:
            return titles
        cont = {"cmcontinue": data["continue"]["cmcontinue"]}


def intros(titles):
    """Plain-text intro of each page, 20 at a time (the TextExtracts limit)."""
    out = {}
    for i in range(0, len(titles), 20):
        batch = titles[i:i + 20]
        cont = {}
        while True:
            data = call({"action": "query", "prop": "extracts", "exintro": "1", "explaintext": "1",
                         "exlimit": "20", "titles": "|".join(batch), **cont})
            for page in data["query"].get("pages", []):
                if page.get("extract"):
                    out[page["title"]] = page["extract"].strip()
            if "continue" not in data:
                break
            cont = {k: v for k, v in data["continue"].items()}
        print(f"intros {min(i + 20, len(titles))}/{len(titles)}", file=sys.stderr)
    return out


def main(path):
    tasks = {t: False for t in members("Programming_Tasks")}
    for t in members("Draft_Programming_Tasks"):
        tasks.setdefault(t, True)
    solved = {lang: set(members(cat)) for lang, cat in OURS.items()}
    text = intros(sorted(tasks))
    rows = [{"title": t, "draft": d, "intro": text.get(t, ""),
             "solved": sorted(lang for lang, pages in solved.items() if t in pages)}
            for t, d in sorted(tasks.items())]
    with open(path, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=0)
    print(f"{len(rows)} tasks ({sum(r['draft'] for r in rows)} drafts) -> {path}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "tasks.json")
