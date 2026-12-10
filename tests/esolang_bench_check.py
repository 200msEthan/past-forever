"""Checks bench/esolang-bench: the output-prediction set and the EsoLang-Bench interpreter adapter.

    python3 tests/esolang_bench_check.py

No network: EsoLang-Bench's own package isn't fetched. A stand-in package with the same base.py names checks that
the adapter loads as theirs would load it.
"""
import importlib
import os
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BENCH = ROOT / "bench" / "esolang-bench"
bad = 0
n = 0


def check(ok, what):
    global bad, n
    n += 1
    if not ok:
        bad += 1
        print("FAIL:", what)


r = subprocess.run(["node", str(BENCH / "build.js"), "--check"], capture_output=True, text=True, encoding="utf-8")
check(r.returncode == 0, "build.js --check: " + r.stderr.strip())

data = json.loads((BENCH / "past_forever_output_pred.json").read_text(encoding="utf-8"))
probs = data["problems"]
check(data["metadata"]["task_type"] == "output_prediction", "task_type is output_prediction")
check(len(probs) == data["metadata"]["total_problems"] == 20, "20 problems")
check(len({p["id"] for p in probs}) == len(probs), "ids are unique")
keys = ["id", "language", "difficulty", "title", "description", "code", "input", "expected_output", "explanation"]
check(all(list(p) == keys for p in probs), "every problem has EsoLang-Bench's output-prediction fields, in order")
for tier in ["easy", "medium", "hard", "extra_hard"]:
    check(sum(p["difficulty"] == tier for p in probs) == 5, "5 problems in " + tier)

sys.path.insert(0, str(BENCH))
pf = importlib.import_module("pf_interpreter")
I = pf.PastForeverInterpreter()
for p in probs:
    res = I.run(p["code"], p["input"])
    check(res.error_type == "ok" and res.stdout.rstrip() == p["expected_output"].rstrip(), p["id"] + " runs to its expected output")

res = I.run("x = \n")
check(res.error_type == "compile_error" and res.exit_code == 1, "a program it can't read is a compile_error")
res = I.run("show 1 / 2\n")
check(res.error_type == "runtime_error" and "does not go into" in res.stderr, "1 / 2 is a runtime_error with the engine's words")
res = I.run("show 1\nif 1: show 2\n")
check(res.error_type == "runtime_error" and res.stdout == "1\n", "a program that reads fine but stops on line 2 is a runtime_error, and keeps what it printed")
res = I.run("show 0.5\n")
check(res.error_type == "compile_error", "a decimal point is a compile_error")
res = I.run("input fans\ninput stars\nshow fans + stars\n", "fans=41\nstars=2\n")
check(res.error_type == "ok" and res.stdout == "43\n", "stdin name=value lines fill the inputs")
res = I.run("input fans = 1\nshow fans\n", b"fans=6\n")
check(res.stdout == "6\n", "stdin as bytes works too")
res = I.run("show 1\n", "typo=3\n")
check(res.error_type == "runtime_error", "a stdin value the program never asks for is the program's runtime_error")

# loaded the way EsoLang-Bench loads it: a module inside a package that has base.py
with tempfile.TemporaryDirectory() as tmp:
    pkg = Path(tmp) / "fake_interpreters"
    pkg.mkdir()
    (pkg / "__init__.py").write_text("", encoding="utf-8")
    (pkg / "base.py").write_text(
        "from dataclasses import dataclass\n"
        "@dataclass\nclass ExecutionResult:\n    stdout: str\n    stderr: str\n    exit_code: int\n    error_type: str\n    trace: object = None\n"
        "class BaseInterpreter:\n    language_name = 'unknown'\n", encoding="utf-8")
    # copied unchanged: outside this repo it can't find the engine until PAST_FOREVER_DIR says where
    (pkg / "past_forever.py").write_text((BENCH / "pf_interpreter.py").read_text(encoding="utf-8"), encoding="utf-8")
    sys.path.insert(0, tmp)
    mod = importlib.import_module("fake_interpreters.past_forever")
    base = importlib.import_module("fake_interpreters.base")
    check(issubclass(mod.PastForeverInterpreter, base.BaseInterpreter), "inside their package it subclasses their BaseInterpreter")
    os.environ.pop("PAST_FOREVER_DIR", None)
    lost = mod.PastForeverInterpreter().run("show 1\n")
    check(lost.error_type == "internal_error" and "PAST_FOREVER_DIR" in lost.stderr, "with no engine to find, it says to set PAST_FOREVER_DIR")
    os.environ["PAST_FOREVER_DIR"] = str(ROOT)
    out = mod.PastForeverInterpreter().run("show 1 / 3\n")
    check(isinstance(out, base.ExecutionResult) and out.stdout.startswith("…666666666667"), "and returns their ExecutionResult")

print(("FAILED: %d of %d checks" % (bad, n)) if bad else ("ok: %d checks" % n))
sys.exit(1 if bad else 0)
