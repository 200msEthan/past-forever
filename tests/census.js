// Checks for the census (census/): the loop list, the statuses, the knockouts, the Siege hand-off, the board and pages.
// Needs python3. No network, no git. Runs a handful of real loops, not the whole census.
"use strict";
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { FAMILIES, loops } = require("../census/families.js");
const census = require("../census/census.js");

let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log("ok  " + name); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "census-test-"));

const row = (id, status, extra = {}) => ({ id, fam: id.split("/")[0], src: "x = 0\nforever: x = 2 ^ x + 1\nshow x", status, verdict: "held", pf: "can't see the end", pfWhy: "", py: "settles", pyProof: false, pyDigits: "580823457793", pyDetail: "stood still", ...extra });

(async () => {
  await check("every loop has its own id, and the list doesn't move", () => {
    const all = loops();
    assert.strictEqual(new Set(all.map((l) => l.id)).size, all.length);
    assert.strictEqual(all.length, 2629); // only ever grows: families.js says add, never change
    assert.strictEqual(all[0].id, "square/c=0");
    assert.strictEqual(all.find((l) => l.id === "tower/a=2,c=4").src, "x = 0\nforever: x = 2 ^ x + 4\nshow x");
    for (const f of FAMILIES) assert.ok(all.some((l) => l.fam === f.id), f.id);
  });

  await check("each verdict gets the right census word", () => {
    const s = census.status;
    assert.strictEqual(s({ kind: "settles" }, {}, "held"), "decided");
    assert.strictEqual(s({ kind: "never" }, {}, "held1"), "decided");
    assert.strictEqual(s({ kind: "cantsee" }, {}, "see"), "seen");
    assert.strictEqual(s({ kind: "cantsee" }, {}, "held"), "open");
    assert.strictEqual(s({ kind: "cantsee" }, {}, "unchecked"), "open");
    assert.strictEqual(s({ kind: "settles" }, {}, "look"), "alarm");
    assert.strictEqual(s({ kind: "noclaim", text: "stopped: 2 does not go into 1. Here you can divide by anything except" }, {}, "noclaim"), "notnum");
    // a crash or a timeout is not a fraction: it must not drop out of the count as "not allowed"
    assert.strictEqual(s({ kind: "noclaim", text: "stopped: took longer than 40 seconds" }, {}, "noclaim"), "failed");
    assert.strictEqual(s({ kind: "noclaim", text: "stopped: it crashed" }, {}, "noclaim"), "failed");
  });

  await check("the real checkers sort four real loops", async () => {
    const pick = ["square/c=3", "self-power/s=2,c=13", "tower/a=2,c=0", "flip-over/c=10", "flip/c=1"];
    const rows = await census.judgeAll(loops().filter((l) => pick.includes(l.id)), 2);
    const by = Object.fromEntries(rows.map((r) => [r.id, r]));
    assert.strictEqual(by["square/c=3"].status, "decided");
    assert.strictEqual(by["square/c=3"].pf, "never settles");
    // the census taught Past Forever these three (12-09): it solves them itself now, and Python agrees
    assert.strictEqual(by["self-power/s=2,c=13"].status, "decided"); // the house's find from issue #128
    assert.strictEqual(by["self-power/s=2,c=13"].verdict, "held");
    assert.strictEqual(by["tower/a=2,c=0"].status, "decided");
    assert.strictEqual(by["tower/a=2,c=0"].verdict, "held");
    assert.strictEqual(by["flip-over/c=10"].status, "decided");
    assert.strictEqual(by["flip-over/c=10"].pf, "…368379351911"); // the root of x × x = x + 10 that ends in 1
    assert.strictEqual(by["flip/c=1"].status, "notnum");
  });

  await check("a checker that crashes stops the count instead of hiding the loop", async () => {
    if (process.platform === "win32") return;
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), "census-py-"));
    fs.writeFileSync(path.join(bin, "python3"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const keep = process.env.PATH;
    process.env.PATH = bin + path.delimiter + keep;
    try {
      const rows = await census.judgeAll(loops().filter((l) => l.id === "square/c=3"), 1);
      assert.strictEqual(rows[0].status, "failed");
    } finally { process.env.PATH = keep; }
  });

  await check("a count with a crash in it writes nothing", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "census-main-"));
    const judge = async (ls) => ls.slice(0, 2).map((l, i) => row(l.id, i ? "failed" : "decided", { src: l.src, pfWhy: "it crashed" }));
    await assert.rejects(census.main([dir], judge), /crashed or ran out of time on 1 loops/);
    assert.deepStrictEqual(fs.readdirSync(dir), []);
  });

  await check("a kind of loop with an open Siege issue isn't asked twice", () => {
    // written with Windows line ends, the way some browsers send an issue form
    const issues = [{ number: 128, body: "Attack 13:\r\n\r\n~~~text\r\nx = 2\r\nforever: x = x ^ x + 13\r\nshow x\r\n~~~\r\n" }];
    const seenA = row("self-power/s=2,c=5", "seen", { src: "x = 2\nforever: x = x ^ x + 5\nshow x" });
    const seenB = row("flip/c=2", "seen", { src: "x = 1\nforever: x = 1 / (x + 2)\nshow x" });
    const seenC = row("flip/c=8", "seen", { src: "x = 1\nforever: x = 1 / (x + 8)\nshow x" });
    const t = census.tally([seenA, seenB, seenC], { issues, at: "2026-12-09T00:00:00Z" });
    assert.strictEqual(seenA.issue, 128);
    assert.deepStrictEqual(t.fresh.map((r) => r.id), ["flip/c=2"]); // one example per new kind
    assert.match(census.issueText(t), /x = 1 \/ \(x \+ 2\)/);
  });

  await check("a person's crack and an engine's knockout both show", () => {
    const before = { loops: [{ id: "tower/a=2,c=0", status: "open" }, { id: "tower/a=2,c=1", status: "open" }, { id: "tower/a=2,c=3", status: "cracked" }] };
    const rows = [row("tower/a=2,c=0", "decided", { pf: "…353432948736" }), row("tower/a=2,c=1", "open"), row("tower/a=2,c=2", "open"), row("tower/a=2,c=3", "decided")];
    const t = census.tally(rows, { before, cracked: [{ id: "tower/a=2,c=2", who: "someone", issue: 7 }], at: "2026-12-10T00:00:00Z", commit: "abc1234def" });
    // a loop a person cracked by hand still counts as a knockout when the engine learns it
    assert.deepStrictEqual(t.knocked.map((k) => [k.id, k.from, k.commit]), [["tower/a=2,c=0", "open", "abc1234def"], ["tower/a=2,c=3", "cracked", "abc1234def"]]);
    assert.strictEqual(rows[2].status, "cracked");
    assert.strictEqual(rows[2].crackedBy, "someone");
    assert.strictEqual(t.counts.open, 1);
    assert.strictEqual(t.counts.cracked, 1);
    // the stumper list keeps the cracked one, with who proved it and the issue
    assert.match(census.holdoutsPage({ ...t, history: [] }), /## A person proved these \(1\)[\s\S]*@someone \| \[#7\]/);
  });

  await check("the board and the pages link every loop", () => {
    const rows = [row("tower/a=2,c=1", "open"), row("square/c=3", "decided", { src: "x = 0\nforever: x = x × x + 3\nshow x", pf: "never settles", py: "never", pyProof: true })];
    const t = census.tally(rows, { at: "2026-12-09T00:00:00Z", runUrl: "https://example.invalid/run" });
    t.history = [];
    for (const wide of [true, false]) {
      const svg = census.board(t, wide);
      assert.match(svg, /IT SOLVES/);
      // readable at real size: the wide board shows at about half size on GitHub, the phone one under half, so no text
      // may go below 24 (wide) or 27 (phone) units, which comes out at 12px or more
      const sizes = [...svg.matchAll(/<text[^>]*font-size="(\d+)"/g)].map((m) => +m[1]);
      assert.ok(Math.min(...sizes) >= (wide ? 24 : 27), `smallest text is ${Math.min(...sizes)}`);
      if (wide) {
        // the right-hand status ("10 proved elsewhere" at its longest) must start after the bar ends
        const barEnd = Math.max(...[...svg.matchAll(/<rect x="700" y="[\d.]+" width="(\d+)"/g)].map((m) => 700 + +m[1]));
        assert.ok(1520 - "10 proved elsewhere".length * 26 * 0.62 > barEnd + 20, `status runs into the bar (bar ends at ${barEnd})`);
      }
      assert.match(svg, /50\.0%/); // 1 of 2 real loops, rounded down
      assert.ok(!/NaN|undefined/.test(svg), "no broken numbers");
      assert.match(svg, /x = 2 \^ x \+ 1/);
    }
    const page = census.holdoutsPage(t);
    assert.match(page, /## Undecided \(1\)/);
    assert.ok(page.includes(census.PLAY(rows[0].src)), "run it links to the playground");
    assert.match(page, /template=census\.yml&title=Census%3A\+tower%2Fa%3D2%2Cc%3D1&loop=/);
    const fam = census.familyPage(t, FAMILIES.find((f) => f.id === "square"));
    assert.ok(fam.includes(census.PLAY(rows[1].src)));
    assert.ok(!/crack it/.test(fam), "a decided loop has nothing to crack");
  });

  await check("writing keeps the knockout history and asks only when there's something new", () => {
    const dir = path.join(tmp, "data");
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "knockouts.jsonl"), JSON.stringify({ at: "2026-12-01T00:00:00Z", id: "old", src: "x = 0\nforever: x = 3 ^ x\nshow x", pf: "…1", commit: "1111111" }) + "\n");
    const t = census.tally([row("tower/a=2,c=1", "open")], { at: "2026-12-09T00:00:00Z" });
    census.write(dir, t);
    for (const f of ["census.json", "census.svg", "census-phone.svg", "HOLDOUTS.md", "families/tower.md"]) assert.ok(fs.existsSync(path.join(dir, f)), f);
    assert.ok(!fs.existsSync(path.join(dir, "out", "census_issue.md")));
    assert.match(fs.readFileSync(path.join(dir, "census.svg"), "utf8"), /1111111/); // the old knockout still shows
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "census.json"), "utf8")).counts.open, 1);
  });

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${n} census checks passed`);
})().catch((e) => { console.error(e); process.exit(1); });
