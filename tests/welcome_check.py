"""Offline check for the welcome workflow's merge thank-yous: a fake `gh`, no network. Runs under pytest or on
its own (python3 tests/<this file>). The sweep reads every pull request updated in the last 2 days, and an old
merged one shows up there too when someone comments on it or labels it. It must thank only fresh merges, or
a thank-you lands weeks late (or twice)."""
import os
import shutil
import stat
import subprocess
import sys
import tempfile
import textwrap
from pathlib import Path

FLOW = (Path(__file__).resolve().parent.parent / ".github" / "workflows" / "welcome.yml").read_text(encoding="utf-8")
PR_SCRIPT = textwrap.dedent(FLOW.split("  pull-requests:\n", 1)[1].split("- run: |\n", 1)[1])

FAKE_GH = r'''#!/usr/bin/env bash
args="$*"
case "$args" in
  *"pulls?state=all"*) printf '%s' "$FAKE_PULLS" ;;
  *"/files"*) echo "README.md" ;;
  *"/comments -f body="*) printf '%s\n===\n' "$args" >> "$FAKE_LOG" ;;
  *"comments?per_page"*) echo "" ;;
  *"search/issues"*) echo 0 ;;
esac
'''


def run_sweep(pulls):
    with tempfile.TemporaryDirectory() as tmp:
        gh = Path(tmp) / "gh"
        gh.write_text(FAKE_GH, encoding="utf-8")
        gh.chmod(gh.stat().st_mode | stat.S_IEXEC)
        log = Path(tmp) / "posts.log"
        log.write_text("", encoding="utf-8")
        env = dict(os.environ, PATH=f"{tmp}{os.pathsep}{os.environ['PATH']}", REPO="connabyss/x",
                   OWNER_LOGIN="connabyss", EASY="E", GUIDE="G", DISCUSS="D", AUTO="auto", ASK="what brought you here?", ASK_MARK="<!-- welcome:asked-door -->", NAME="X",
                   RELEASE_NOTE="", PLAYGROUND="", PLAY_URL="", TREE="T", SINCE="2026-12-01T12:00:00Z", FAKE_PULLS=pulls, FAKE_LOG=str(log))
        subprocess.run(["bash", "-c", PR_SCRIPT], env=env, check=True, capture_output=True, text=True)
        return log.read_text(encoding="utf-8").split("===\n")[:-1]


def test_first_issue_hello_asks_once():
    issue_job = FLOW.split("  first-issue:\n", 1)[1].split("\n  pull-requests:\n", 1)[0]
    assert "$ASK\n" in issue_job and "Skipping it is totally fine." in FLOW  # optional, never pushy
    # a re-run replays the same issues event: the marker already on the issue stops a second hello
    assert 'grep -qF "$ASK_MARK"' in issue_job and issue_job.index("$ASK_MARK") < issue_job.index('body="Hi @')
    # only the bot's own comments count, and the lookup is a plain assignment so set -e stops a failed read
    assert 'said=$(gh api --paginate "repos/$REPO/issues/$NUMBER/comments' in issue_job
    assert 'select(.user.login == "github-actions[bot]")' in issue_job
    assert 'grep -qF "$ASK_MARK" <<<"$said"' in issue_job


def test_only_fresh_merges_are_thanked():
    if sys.platform == "win32" or not shutil.which("bash"):
        return  # the workflow step is bash
    t = "\t2026-11-01T00:00:00Z\tfix: a thing (#9)\t\n"  # created_at, title, issues it closes
    posts = run_sweep("1\tamy\tUser\tclosed\t2026-12-02T01:00:00Z" + t   # merged yesterday: thanked
                      + "2\tben\tUser\tclosed\t2026-11-10T01:00:00Z" + t)  # merged weeks ago, just commented on
    assert len(posts) == 1, posts
    assert "issues/1/comments" in posts[0] and "Merged, your first one. Clean work. Thanks @amy." in posts[0]
    # CH 12-11 (connabyss PR 88): the title is never spliced into our sentence; with no description, the main file
    assert "It changes `README.md`.\n\nIt's in [README.md](T/blob/main/README.md) now." in posts[0]
    assert "A thing" not in posts[0] and "made it in" not in posts[0] and "(#9)" not in posts[0]
    assert "connabyss.github.io/room/" in posts[0]  # a first merge links the gene it earned


def test_a_coderabbit_review_skips_the_first_pr_hello():
    # CH on bite #371: the cheerful hello landed between two CodeRabbit reviews that found major bugs. Once a
    # review is in, the hello would read like it missed them, so the reviews lookup counts CodeRabbit's too.
    line = next(x for x in PR_SCRIPT.splitlines() if "select(.user.login ==" in x and "| .id" in x)
    assert '.user.login == \\"$OWNER_LOGIN\\"' in line and '.user.login == \\"coderabbitai[bot]\\"' in line
    # its quick summary comment is not a review: only the owner's comments mark $said
    said = PR_SCRIPT.split('said=$(gh api --paginate "repos/$REPO/issues/$number/comments', 1)[1].split('body=""', 1)[0]
    assert "coderabbitai" not in said


def test_the_hello_promises_no_reply_it_cannot_keep():
    # the doorbell answers at the next check-in, which can be hours away: "a real reply is on its way" overpromised
    assert 'AUTO: "<sub>This hello is automatic.</sub>"' in FLOW
    assert "on its way" not in FLOW


def test_our_own_pull_requests_do_not_wake_the_sweep():
    # CH 12-10: every push to one of our own pull requests started codeql, which woke this sweep for nothing (it
    # skips the owner and bots). Only those branches are left out: a fork's pull request still wakes it right away.
    trig = FLOW.split("\non:\n", 1)[1].split("\n\n", 1)[0]
    run = trig.split("  workflow_run:\n", 1)[1].split("\n  schedule:", 1)[0]
    assert "workflows: [codeql]" in run and "types: [requested]" in run
    keys = [x.strip() for x in run.splitlines() if x.strip() and not x.strip().startswith("#")]  # live lines only
    assert 'branches-ignore: ["claude/**", "dependabot/**"]' in keys
    assert not any(k.startswith("branches:") for k in keys)  # an allow-list would drop forks' pull requests


def quote(body, files=""):
    """Run the workflow's own "what changed" snippet on a PR description."""
    snip = FLOW.split('FILES="$files" python3 -c \'\n', 1)[1].split("\n          ' 2>/dev/null", 1)[0]
    # PYTHONIOENCODING: Windows prints with cp1252 otherwise, and the zero-width space after @ breaks it
    env = dict(os.environ, BODY=body, FILES=files, PYTHONIOENCODING="utf-8")
    return subprocess.run([sys.executable, "-c", textwrap.dedent(snip)], env=env, check=True,
                          capture_output=True, text=True, encoding="utf-8").stdout.strip()


def test_the_thank_you_quotes_their_first_real_sentence():
    # CH 12-11 (connabyss PR 88): their words, quoted, never the title spliced into our sentence
    assert quote("## What this changes\n\nFixes #52.\n\nAdds lcm. Also gcd.\n") == "> Adds lcm."
    assert quote("- [x] Tests pass.\n\nThe real change is here.\n") == "> The real change is here."  # not a checklist
    assert quote("Handle EOF.\n") == "> Handle EOF."  # a short sentence counts
    # trawl PR 160: "e.g." is not the end of a sentence
    assert quote("It writes the stack, e.g. `1 dup <5 5>`. Then more.\n") == "> It writes the stack, e.g. `1 dup <5 5>`."
    assert quote("Supports lists, maps, etc. Fixes empty input.\n") == "> Supports lists, maps, etc."  # "etc." can end one
    assert quote("Summary\n\nIt does a thing.\n") == "> It does a thing."  # a lone heading word doesn't
    assert quote("Fixes the crash reported in #12.\n") == "> Fixes the crash reported in #12."
    assert quote("Closes #3 and #4.\n\nAdds a word.\n") == "> Adds a word."
    assert quote("", "tests/test_x.py\ndocs/User Guide.md\n") == "It changes `User Guide.md`."
    assert quote("Thanks @bob for this one.\n") == "> Thanks @​bob for this one."
    assert quote("#123 now handles empty input.\n") == "> #123 now handles empty input."  # not a heading
    assert quote("```\npython tool.py --check\n```\n\nIt checks the tool.\n") == "> It checks the tool."  # not code


if __name__ == "__main__":
    test_first_issue_hello_asks_once()
    test_only_fresh_merges_are_thanked()
    test_a_coderabbit_review_skips_the_first_pr_hello()
    test_the_hello_promises_no_reply_it_cannot_keep()
    test_our_own_pull_requests_do_not_wake_the_sweep()
    test_the_thank_you_quotes_their_first_real_sentence()
    print("welcome check: ok")
