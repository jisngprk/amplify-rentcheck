// RentCheck server-parity tests — the Lambda scorer (amplify/functions/
// verify-listing/scoring.ts) must agree with the browser scorer
// (app.js) on every demo scenario. If the two disagree, the "server
// re-check" line in the UI would contradict the page score.
// Run with: node tests/test_server_parity.js
// Needs TypeScript to transpile scoring.ts: `npm install` (dev deps)
// or the sandbox at ~/workspace/.tscheck-sandbox. Exit 0 = all pass.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

let ts = null;
const candidates = [
  "typescript",
  path.join(__dirname, "..", "node_modules", "typescript"),
  "/home/hatch/workspace/.tscheck-sandbox/node_modules/typescript",
];
for (const c of candidates) {
  try { ts = require(c); break; } catch (e) { /* try next */ }
}
if (!ts) {
  console.error("PARITY TEST SKIPPED: TypeScript not found. Run `npm install` in the project dir first.");
  process.exit(2);
}

const src = fs.readFileSync(
  path.join(__dirname, "..", "amplify", "functions", "verify-listing", "scoring.ts"),
  "utf8"
);
const compiled = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const Module = require("module");
const m = new Module("scoring.ts", module);
m._compile(compiled.outputText, path.join(__dirname, "scoring.compiled.js"));
const server = m.exports;

const app = require("../app.js");

let passed = 0;
for (const sc of app.SCENARIOS) {
  const browserInput = app.parseListing(sc.text);
  browserInput.neighborhoodId = sc.neighborhoodId;
  const browser = app.scoreListing(browserInput);
  const parsed = server.parseListingServer(sc.text);
  const srv = server.scoreServer(parsed, sc.neighborhoodId);
  assert.strictEqual(srv.score, browser.score,
    sc.id + ": server " + srv.score + " vs browser " + browser.score);
  assert.strictEqual(srv.verdict, browser.verdict,
    sc.id + ": server verdict " + srv.verdict + " vs browser " + browser.verdict);
  assert.strictEqual(srv.firstMonth, browser.firstMonth,
    sc.id + ": server first-month " + srv.firstMonth + " vs browser " + browser.firstMonth);
  passed++;
  console.log("PASS: server parity '" + sc.title + "' — " + srv.score + "/100 (" + srv.verdict + ")");
}

// Spot-check: an empty listing scores the same (100, no rent to compare).
const emptySrv = server.scoreServer(server.parseListingServer(""), "manhattan");
const emptyBrowser = app.scoreListing({ neighborhoodId: "manhattan", rent: null, deposit: null, fees: 0 });
assert.strictEqual(emptySrv.score, emptyBrowser.score, "empty listing parity");
passed++;
console.log("PASS: server parity on empty listing — " + emptySrv.score + "/100");

console.log("\nAll " + passed + " server-parity tests passed.");
