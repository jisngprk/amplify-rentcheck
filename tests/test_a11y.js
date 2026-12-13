// RentCheck accessibility audit — axe-core + real headless Chromium (Playwright).
// Run with: node tests/test_a11y.js  (also part of `npm test`)
// Serves the project dir on localhost, injects axe-core, and runs the
// audit on the initial page, on all 4 demo results, and on the saved
// list, at desktop and mobile widths. No AWS, no network beyond
// localhost. Exit 0 = no critical or serious violations in any state.
//
// This is an automated audit, NOT a screen-reader run: it catches
// missing labels, bad contrast, broken ARIA and heading order, but it
// cannot tell whether a screen reader announces the score sensibly.
// The manual NVDA/VoiceOver procedure is in docs/SCREEN-READER.md —
// that run is still a Park step (no screen reader runs on this VM).
const assert = require("assert");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("/home/hatch/workspace/browser-cli/node_modules/playwright");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".md": "text/plain" };

// axe-core resolves from the repo's own node_modules after `npm install`
// (devDependency), falling back to the loop-3 sandbox location.
function axeSource() {
  const candidates = [
    path.join(ROOT, "node_modules", "axe-core", "axe.min.js"),
    "/tmp/rc-a11y/node_modules/axe-core/axe.min.js",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return fs.readFileSync(c, "utf8");
  }
  throw new Error("axe-core not found — run `npm install` in this directory first (axe-core is a devDependency)");
}

let passed = 0;
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { passed++; console.log("PASS: " + name); });
}

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split("?")[0]);
      const file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end("not found"); return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

// Runs axe on the current page state; fails the check on any
// critical or serious violation. Moderate/minor violations are
// reported but do not fail (they are logged for the next loop).
async function audit(page, stateName, failures) {
  await page.evaluate((src) => {
    if (!window.axe) {
      const s = document.createElement("script");
      s.textContent = src;
      document.head.appendChild(s);
    }
  }, axeSource());
  const results = await page.evaluate(() => window.axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
  }));
  const blocking = results.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  const advisory = results.violations.filter((v) => v.impact === "moderate" || v.impact === "minor");
  for (const v of results.violations) {
    const nodes = v.nodes.map((n) => n.target.join(" ")).join("; ");
    console.log("  [" + v.impact + "] " + stateName + " — " + v.id + ": " + v.help + " (" + nodes + ")");
  }
  if (blocking.length) {
    failures.push(stateName + ": " + blocking.map((v) => v.id).join(", "));
  }
  return { blocking: blocking.length, advisory: advisory.length };
}

(async () => {
  const { server, port } = await serve();
  const base = "http://127.0.0.1:" + port + "/";
  const browser = await chromium.launch();
  const failures = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "networkidle" });

    await check("axe audit: initial page (no result yet), zero critical/serious", async () => {
      const r = await audit(page, "initial", failures);
      assert.strictEqual(r.blocking, 0, "blocking violations: " + failures.join(" | "));
    });

    const demos = ["Too good to be true", "Overpriced but real", "Fair deal", "Hidden-fees trap"];
    for (const title of demos) {
      await check("axe audit: demo '" + title + "' result, zero critical/serious", async () => {
        await page.getByRole("button", { name: title }).click();
        const r = await audit(page, "demo:" + title, failures);
        assert.strictEqual(r.blocking, 0, "blocking violations: " + failures.join(" | "));
      });
    }

    await check("axe audit: saved list populated, zero critical/serious", async () => {
      await page.locator("#saveBtn").click();
      await page.waitForFunction(() => document.querySelectorAll("#savedList li").length === 1);
      const r = await audit(page, "saved-list", failures);
      assert.strictEqual(r.blocking, 0, "blocking violations: " + failures.join(" | "));
    });

    await check("axe audit: mobile 390px fair-deal result, zero critical/serious", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(base, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Fair deal" }).click();
      const r = await audit(page, "mobile:fair-deal", failures);
      assert.strictEqual(r.blocking, 0, "blocking violations: " + failures.join(" | "));
    });

    await check("keyboard: skip link is first tab stop and focuses the check panel", async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(base, { waitUntil: "networkidle" });
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => document.activeElement && document.activeElement.className);
      assert.ok(String(focused).includes("skip-link"), "first Tab stop should be the skip link, got: " + focused);
      await page.keyboard.press("Enter");
      const activeId = await page.evaluate(() => document.activeElement && document.activeElement.id);
      assert.strictEqual(activeId, "checkPanel", "skip link should focus #checkPanel, got: " + activeId);
      assert.strictEqual(errors.length, 0, "console errors: " + errors.join(" | "));
    });

    console.log("\nAll " + passed + " a11y checks passed.");
    if (failures.length) console.log("Blocking failures: " + failures.join(" | "));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error("A11Y TEST FAILED:", e.message); process.exit(1); });
