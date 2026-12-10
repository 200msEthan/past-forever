# Past Forever for EsoLang-Bench

[EsoLang-Bench](https://arxiv.org/abs/2603.09678) ([code](https://github.com/Lossfunk/EsolangBench), MIT) tests AI
models on esoteric languages, where they can't lean on memory. Its headline: the same 80 problems that top models
solve 100% of in Python or JavaScript score 0 to 11% in Brainfuck, Befunge-98, Whitespace, Unlambda and Shakespeare.
This folder puts Past Forever in the benchmark's own formats, so it can be run next to those five.

| File | What it is |
|---|---|
| [past_forever_output_pred.json](past_forever_output_pred.json) | 20 "what does this program print?" problems, 5 per tier, in the exact shape of EsoLang-Bench's `esolang_output_pred.json` |
| [build.js](build.js) | writes that file; every `expected_output` is printed by the engine, never typed by hand |
| [pf_interpreter.py](pf_interpreter.py) | Past Forever behind EsoLang-Bench's interpreter interface (`run(code, stdin, timeout_seconds)` returning an `ExecutionResult`), by calling `node cli.js -`. Copied into their repo, set `PAST_FOREVER_DIR` to a Past Forever checkout |

`node bench/esolang-bench/build.js --check` and `python3 tests/esolang_bench_check.py` run in CI. The second runs all
20 problems through the adapter and checks the adapter loads as a module inside a package shaped like theirs.

## Why output prediction

Predicting what a Past Forever program prints is where the language is strangest. Numbers grow to the left, `1 / 3`
prints `…666666666667`, a loop can run forever and the program carries on, and the answer can be `never settles`.
A model has to reason about 10-adic limits, not recall syntax. The answers are exact digit strings, so grading is a
plain string match, and the reference engine is the grader.

## Where it doesn't fit (yet)

EsoLang-Bench's main track asks a model to *write* a program for 80 text problems ("echo a line", "reverse a string")
that read stdin. Past Forever reads only numbers (`input n = 7`), has no strings and no unbounded `while`, so most of
those 80 can't be written in it. The output-prediction track has no such need, which is why this set starts there.
Their contribution rules for a new language (paper, Appendix N) ask for a permissive open-source interpreter (MIT
here), at least 20 author-verified problems per tier, and a scarcity datasheet from GitHub topic counts. On that count:
the [past-forever topic](https://github.com/topics/past-forever) had 0 public repositories on 2026-12-10, against
684,596 for Python and 2,028 for Brainfuck in the paper's Figure 1.

The interpreters in their repo are pure Python. This adapter calls Node instead of porting the engine, so there is
only one engine to trust.
