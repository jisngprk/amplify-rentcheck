// RentCheck UI tests — real headless Chromium (Playwright).
// Run with: node tests/test_ui.js
// Serves the project dir on localhost, clicks the 4 demo scenarios,
// checks the currency warning, and exercises save/compare (localStorage).
// Also checks the score dial / progressbar semantics, and that the auth
// panel and server re-check stay hidden before deploy.
// No AWS, no network beyond localhost. Exit 0 = all pass.
const assert = require("assert");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("/home/hatch/workspace/browser-cli/node_modules/playwright");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".md": "text/plain" };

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

(async () => {
  const { server, port } = await serve();
  const base = "http://127.0.0.1:" + port + "/";
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "networkidle" });

    await check("page loads with 4 demo scenarios and no console errors", async () => {
      const count = await page.locator(".scenario-btn").count();
      assert.strictEqual(count, 4, "expected 4 demo buttons, got " + count);
      assert.strictEqual(errors.length, 0, "console errors: " + errors.join(" | "));
    });

    const expected = [
      ["Too good to be true", "10/100", "Likely scam"],
      ["Overpriced but real", "65/100", "Check carefully"],
      ["Fair deal", "100/100", "Fair deal"],
      ["Hidden-fees trap", "65/100", "Check carefully"],
    ];
    for (const [title, score, verdict] of expected) {
      await check("demo '" + title + "' scores " + score + " (" + verdict + ")", async () => {
        await page.getByRole("button", { name: title }).click();
        assert.strictEqual(await page.locator("#scoreNumber").textContent(), score);
        assert.ok((await page.locator("#verdict").textContent()).includes(verdict));
      });
    }

    await check("hidden-fees demo shows first-month total $11,100", async () => {
      await page.getByRole("button", { name: "Hidden-fees trap" }).click();
      const summary = await page.locator("#summaryLine").textContent();
      assert.ok(summary.includes("$11,100"), "expected $11,100 in: " + summary);
    });

    await check("cloud sync stays off before deploy (local save only)", async () => {
      const status = await page.locator("#cloudStatus").textContent();
      assert.ok(status.includes("Saved on this device only"), "expected local-only status, got: " + status);
    });

    await check("currency mismatch warns for £ text on a $ neighborhood", async () => {
      await page.locator("#listingText").fill("Lovely 1 bedroom in Camden, £2,100 per month, deposit £2,100, viewing available.");
      await page.locator("#neighborhood").selectOption("manhattan");
      await page.locator("#checkBtn").click();
      const flags = await page.locator("#flagsList").textContent();
      assert.ok(flags.includes("Currency mismatch"), "expected currency warning in flags: " + flags);
    });

    await check("save/compare: two saved checks list best score first", async () => {
      await page.getByRole("button", { name: "Too good to be true" }).click();
      await page.locator("#saveBtn").click();
      await page.getByRole("button", { name: "Fair deal" }).click();
      await page.locator("#saveBtn").click();
      await page.waitForFunction(() => document.querySelectorAll("#savedList li").length === 2);
      const items = await page.locator("#savedList li").allTextContents();
      assert.ok(items[0].includes("100/100"), "best score first, got: " + items[0]);
      assert.ok(items[1].includes("10/100"), "second: " + items[1]);
      // Remove one, then clear the rest.
      await page.locator("#savedList [data-remove]").first().click();
      await page.waitForFunction(() => document.querySelectorAll("#savedList li").length === 1);
      await page.locator("#clearSavedBtn").click();
      await page.waitForFunction(() => document.querySelector("#savedList").textContent.includes("No saved checks yet"));
    });

    await check("mobile 390px has no horizontal overflow", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(base, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Fair deal" }).click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, "horizontal overflow: " + overflow + "px");
    });

    await check("score dial announces the score (role=img, progressbar value matches)", async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(base, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Fair deal" }).click();
      assert.strictEqual(await page.locator("#scoreDial").getAttribute("aria-label"), "Score 100 out of 100 — Fair deal");
      assert.strictEqual(await page.locator("#scoreBarWrap").getAttribute("aria-valuenow"), "100");
      assert.strictEqual(await page.locator("#dialNumber").textContent(), "100");
      await page.getByRole("button", { name: "Too good to be true" }).click();
      assert.strictEqual(await page.locator("#scoreDial").getAttribute("aria-label"), "Score 10 out of 100 — Likely scam — walk away");
      assert.strictEqual(await page.locator("#scoreBarWrap").getAttribute("aria-valuenow"), "10");
    });

    await check("auth panel and server re-check stay hidden before deploy (local only)", async () => {
      assert.strictEqual(await page.locator("#authPanel").isVisible(), false, "auth panel must be hidden pre-deploy");
      assert.strictEqual(await page.locator("#serverCheck").isVisible(), false, "server re-check line must be hidden pre-deploy");
      assert.strictEqual(await page.locator(".skip-link").getAttribute("href"), "#checkPanel");
    });

    console.log("\nAll " + passed + " UI tests passed.");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error("UI TEST FAILED:", e.message); process.exit(1); });
