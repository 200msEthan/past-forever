// Checks for the README's "days without being broken" sign (media/sign/make_sign.js). No git, no network.
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { parseBreakers, stats } = require("../media/sign/make_sign.js");

let n = 0;
const check = (name, fn) => { fn(); n++; console.log("ok  " + name); };

const md = `# Hall of Fame
## Finds
1. **A find.** Not a break. ([fix](https://github.com/x/y/commit/aaaaaaa))
## Breakers
Intro.

1. **Leo AI in Brave (Qwen).** A loop. ([fix](https://github.com/x/y/commit/cb8d281b857e))
2. **The Liar Race: Haiku.** Not a break, a check. ([the record](https://github.com/x/y/commit/5579eae6))
3. **The LMArena agent, in a live duel.** Two lines
   long. ([fix](https://github.com/x/y/commit/86134f61))
`;

check("only Breakers entries with a fix link count", () => {
  assert.deepStrictEqual(parseBreakers(md), [
    { name: "LEO AI IN BRAVE", sha: "cb8d281b857e" },
    { name: "THE LMARENA AGENT", sha: "86134f61" },
  ]);
});

check("days since the last fix, the best previous record and the count", () => {
  const d = (s) => new Date(s);
  const s = stats([d("2026-11-16T03:52:15Z"), d("2026-11-20T02:38:00Z"), d("2026-11-18T04:00:00Z")], d("2026-12-04T08:00:00Z"));
  assert.deepStrictEqual(s, { days: 14, record: 2, count: 3 });
  const old = stats([d("2026-11-01T00:00:00Z"), d("2026-11-21T23:59:00Z")], d("2026-11-25T00:00:01Z"));
  assert.deepStrictEqual(old, { days: 4, record: 20, count: 2 });
});

check("one break has no previous record yet, and none means no count at all", () => {
  assert.deepStrictEqual(stats([new Date("2026-11-16T00:00:00Z")], new Date("2026-11-19T00:00:00Z")), { days: 3, record: null, count: 1 });
  assert.deepStrictEqual(stats([], new Date()), { days: null, record: null, count: 0 });
});

check("a fix landing today resets the sign to 0", () => {
  const s = stats([new Date("2026-12-01T00:00:00Z"), new Date("2026-12-04T23:00:00Z")], new Date("2026-12-04T23:30:00Z"));
  assert.strictEqual(s.days, 0);
  assert.strictEqual(s.record, 3);
});

check("the real Hall of Fame still parses", () => {
  const real = parseBreakers(fs.readFileSync(path.join(__dirname, "..", "HALL_OF_FAME.md"), "utf8"));
  assert.ok(real.length >= 8, "found " + real.length + " breakers");
});

console.log(`${n} sign checks passed, 0 failures`);
