"""Past Forever for EsoLang-Bench's harness.

EsoLang-Bench (github.com/Lossfunk/EsolangBench) runs every language through an interpreter class with one method,
run(code, stdin, timeout_seconds), that returns an ExecutionResult (stdout, stderr, exit_code, error_type). This
file gives Past Forever that same shape by calling the reference engine, `node cli.js -`, so there is no second
engine to drift from the first. Needs Node 18+.

Past Forever reads numbers, not text: a program names its inputs (`input n = 7`), and stdin here may carry one
`name=value` per line, which become `--set name=value`.

Drop it into esolang_bench/interpreters/ and it subclasses their BaseInterpreter; on its own it still runs. Outside
this repo, set PAST_FOREVER_DIR to a Past Forever checkout (the folder with cli.js and forever.js); inside this repo it
finds the engine by itself.
"""
from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

HOME = Path(__file__).resolve().parents[2]  # bench/esolang-bench/ -> the repo root, when it sits in this repo


def engine_dir():
    """Where cli.js and forever.js are: PAST_FOREVER_DIR if set (read on every call), else this repo."""
    return Path(os.environ.get("PAST_FOREVER_DIR") or HOME)

try:  # inside EsoLang-Bench
    from .base import BaseInterpreter, ExecutionResult  # type: ignore
except ImportError:  # standalone
    BaseInterpreter = object

    @dataclass
    class ExecutionResult:  # same fields as theirs
        stdout: str
        stderr: str
        exit_code: int
        error_type: str
        trace: Optional[dict] = None


class PastForeverInterpreter(BaseInterpreter):
    language_name = "Past Forever"

    def run(self, code, stdin=None, timeout_seconds=5.0):
        if isinstance(stdin, bytes):
            stdin = stdin.decode("utf-8", "replace")
        sets = []
        for line in (stdin or "").splitlines():
            if line.strip():
                sets += ["--set", line.strip()]
        home = engine_dir()
        if not (home / "cli.js").is_file():
            return ExecutionResult("", f"Past Forever internal error: no cli.js in {home}; set PAST_FOREVER_DIR", 1, "internal_error")
        try:
            p = subprocess.run(["node", str(home / "cli.js"), "-", *sets], input=code, capture_output=True, text=True,
                               encoding="utf-8", timeout=timeout_seconds)
        except subprocess.TimeoutExpired:
            return ExecutionResult("", f"Past Forever timeout after {timeout_seconds:.2f}s", 1, "timeout_error")
        except OSError as exc:
            return ExecutionResult("", f"Past Forever internal error: {exc}", 1, "internal_error")
        out = p.stdout
        # the engine writes "stopped: ..." (to stderr) for a program it refuses (a parse error, a wrong input, a bad operation)
        # and exits 1. Whether it couldn't read the program or stopped while running it, the engine's own parser says.
        stopped = next((l for l in (out + "\n" + p.stderr).splitlines() if l.startswith("stopped:")), None)
        if stopped:
            kind = "compile_error" if not self._parses(home, code) else "runtime_error"
            return ExecutionResult(out, stopped, 1, kind)
        if p.returncode != 0:  # stopped without saying why: the engine itself failed
            return ExecutionResult(out, p.stderr.strip(), 1, "internal_error")
        return ExecutionResult(out, p.stderr, 0, "ok")

    @staticmethod
    def _parses(home, code):
        js = "require(process.argv[1]).parse(require('fs').readFileSync(0, 'utf8'))"
        try:
            return subprocess.run(["node", "-e", js, str(home / "forever.js")], input=code, capture_output=True,
                                  text=True, encoding="utf-8", timeout=10).returncode == 0
        except (subprocess.TimeoutExpired, OSError):
            return True  # can't tell: call it a runtime error, never blame the program's spelling by guess

    def _execute(self, code, stdin):  # their BaseInterpreter.run calls this
        return self.run(code, stdin)

