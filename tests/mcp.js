// Checks for mcp.js, the MCP server: it starts, lists its tools, runs a program and makes a Siege link. No network.
"use strict";
const assert = require("assert");
const path = require("path");
const { spawnSync } = require("child_process");

let n = 0;
const check = (name, fn) => { fn(); n++; console.log("ok  " + name); };
const talk = (msgs) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, "..", "mcp.js")], { input: msgs.map((m) => (typeof m === "string" ? m : JSON.stringify(m))).join("\n") + "\n", timeout: 60000 });
  return r.stdout.toString().trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
};

check("it says hello, ignores the notification and lists four tools", () => {
  const [init, list] = talk([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
  ]);
  assert.strictEqual(init.result.serverInfo.name, "past-forever");
  // it answers with the one protocol it speaks, never just echoes the client's
  const [other] = talk([{ jsonrpc: "2.0", id: 9, method: "initialize", params: { protocolVersion: "1999-01-01", capabilities: {} } }]);
  assert.strictEqual(other.result.protocolVersion, "2025-06-18");
  assert.deepStrictEqual(list.result.tools.map((t) => t.name), ["run_program", "language_guide", "attack_past_forever", "siege_attack_link"]);
});

check("run_program gives the own square's digits and the rule behind them", () => {
  const [r] = talk([{ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "run_program", arguments: { program: "x = 5\nforever: x = x × x\nshow x" } } }]);
  const out = JSON.parse(r.result.content[0].text);
  assert.match(out.lines[0].text, /918212890625$/);
  assert.ok(out.lines[0].why, "every answer comes with its rule");
  assert.strictEqual(r.result.isError, false);
});

check("a program that stops with an error is an answer, and an unknown tool is an error", () => {
  const [stop, none, bad] = talk([
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "run_program", arguments: { program: "show 1\nshow y" } } },
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "nope", arguments: {} } },
    "{not json",
  ]);
  assert.ok(JSON.parse(stop.result.content[0].text).error);
  assert.strictEqual(stop.result.isError, true);
  assert.strictEqual(none.error.code, -32602);
  assert.strictEqual(bad.error.code, -32700);
});

check("the Siege link fills in the loop and the AI's name", () => {
  const [r] = talk([{ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "siege_attack_link", arguments: { program: "x = 2\nforever: x = 7 ^ x + 1\nshow x", ai: "test-model" } } }]);
  const u = new URL(r.result.content[0].text);
  assert.strictEqual(u.searchParams.get("template"), "siege.yml");
  assert.strictEqual(u.searchParams.get("ai"), "test-model");
  assert.match(u.searchParams.get("code"), /7 \^ x \+ 1/);
});

check("a loop too long for the Siege is refused, not cut short", () => {
  const [long, padded] = talk([
    { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "siege_attack_link", arguments: { program: "x = 1\nforever: x = x + " + "1".repeat(4100) + "\nshow x" } } },
    { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "siege_attack_link", arguments: { program: "\n".repeat(4000) + "x = 5\nforever: x = x × x\nshow x" } } },
  ]);
  assert.strictEqual(long.result.isError, true);
  assert.match(new URL(padded.result.content[0].text).searchParams.get("code"), /^x = 5/);
});

check("attack_past_forever judges a loop here and sends nothing without submit", () => {
  const [r] = talk([{ jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "attack_past_forever", arguments: { program: "x = 5\nforever: x = x × x\nshow x", ai: "test-model", submit: false } } }]);
  const out = JSON.parse(r.result.content[0].text);
  assert.strictEqual(out.verdict, "held");
  assert.match(out.past_forever, /918212890625$/);
  assert.strictEqual(out.submitted, null);
  assert.match(out.note, /Not sent/);
});

// Sending, against a stand-in for GitHub on this machine: no network.
(async () => {
  const http = require("http");
  const fs = require("fs");
  const os = require("os");
  const { attack } = require("../siege/send.js");
  const got = [];
  const server = http.createServer((req, res) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      got.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(b) });
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ number: 77, html_url: "https://example.test/77" }));
    });
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const api = `http://127.0.0.1:${server.address().port}`;
  const ledger = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pf-mcp-")), "sent.json");
  const judge = () => ({ v: "held", why: "test", claim: { text: "…5" }, py: { says: "settles", digits: "5", detail: "test" } });
  const t0 = new Date("2026-12-08T12:00:00Z");
  const loop = { program: "x = 5\nforever: x = x × x\nshow x", ai: "test<model>", submit: true };

  const sent = await attack(loop, { api, token: "t0k", ledger, judge, now: t0 });
  assert.deepStrictEqual(sent.submitted, { issue: 77, url: "https://example.test/77" });
  assert.strictEqual(got[0].url, "/repos/connabyss/past-forever/issues");
  assert.strictEqual(got[0].auth, "Bearer t0k");
  assert.strictEqual(got[0].body.title, "Siege: testmodel attacks"); // the title the Siege workflow listens for, name cleaned
  const { programFromIssue, aiFromIssue } = require("../siege/attack.js");
  assert.strictEqual(programFromIssue(got[0].body.body), "x = 5\nforever: x = x × x\nshow x"); // the Siege reads it like the form
  assert.strictEqual(aiFromIssue(got[0].body.body), "testmodel");
  n++; console.log("ok  submit: true opens a Siege issue the board reads like the form");

  // rate limits: one every 20 seconds, ten a day, all checked before anything reaches GitHub
  const soon = await attack(loop, { api, token: "t0k", ledger, judge, now: new Date(t0.getTime() + 5000) });
  assert.strictEqual(soon.submitted, null);
  assert.match(soon.note, /20 seconds/);
  for (let i = 1; i < 10; i++) await attack(loop, { api, token: "t0k", ledger, judge, now: new Date(t0.getTime() + i * 30000) });
  const eleventh = await attack(loop, { api, token: "t0k", ledger, judge, now: new Date(t0.getTime() + 600000) });
  assert.match(eleventh.note, /10 attacks sent today/);
  assert.strictEqual(got.length, 10);
  const tomorrow = await attack(loop, { api, token: "t0k", ledger, judge, now: new Date("2026-12-09T00:00:01Z") });
  assert.ok(tomorrow.submitted);
  n++; console.log("ok  sending is capped at one per 20 seconds and ten a day");

  const none = await attack(loop, { api, token: null, ledger: ledger + "2", judge, now: t0 });
  assert.match(none.note, /no GitHub token/);
  assert.strictEqual(got.length, 11);
  n++; console.log("ok  no token: judged, not sent, and it says how to send");

  // only a real true publishes, and the token only goes over https or to this machine
  const sloppy = await attack({ ...loop, submit: "true" }, { api, token: "t0k", ledger: ledger + "3", judge, now: t0 });
  assert.strictEqual(sloppy.submitted, null);
  const plain = await attack(loop, { api: "http://example.com", token: "t0k", ledger: ledger + "3", judge, now: t0 });
  assert.match(plain.note, /https/);
  assert.strictEqual(got.length, 11);
  n++; console.log("ok  submit must be true, and the token never goes over plain http to another machine");

  // two sends at once share one count: the slot is written down before the POST starts
  const both = await Promise.all([attack(loop, { api, token: "t0k", ledger: ledger + "4", judge, now: t0 }), attack(loop, { api, token: "t0k", ledger: ledger + "4", judge, now: t0 })]);
  assert.strictEqual(both.filter((r) => r.submitted).length, 1);
  assert.strictEqual(got.length, 12);
  // no answer from GitHub is "unknown", not "not sent", so nobody retries blind
  const deaf = http.createServer((req) => req.socket.destroy());
  await new Promise((ok) => deaf.listen(0, "127.0.0.1", ok));
  const lost = await attack(loop, { api: `http://127.0.0.1:${deaf.address().port}`, token: "t0k", ledger: ledger + "5", judge, now: t0 });
  assert.strictEqual(lost.maybe_sent, true);
  assert.match(lost.note, /before sending again/);
  deaf.close();
  // a clear no from GitHub is "not sent", never "maybe"
  const no = http.createServer((req, res) => { res.writeHead(403, { "Content-Type": "application/json" }); res.end('{"message":"nope"}'); });
  await new Promise((ok) => no.listen(0, "127.0.0.1", ok));
  const refused = await attack(loop, { api: `http://127.0.0.1:${no.address().port}`, token: "t0k", ledger: ledger + "6", judge, now: t0 });
  assert.ok(!refused.maybe_sent && /Not sent: GitHub said 403: nope/.test(refused.note));
  no.close();
  n++; console.log("ok  two sends at once take one slot, and a lost answer says check before resending");
  server.close();
  console.log(`${n} mcp checks passed, 0 failures`);
})().catch((e) => { console.error(e); process.exit(1); });
