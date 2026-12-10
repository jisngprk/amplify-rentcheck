// RentCheck logic tests — run with: node tests/test_logic.js
// Covers parser extraction, scorer verdict bands for all 4 demo scenarios,
// and edge cases (empty input, no numbers, absurd values).
const assert = require("assert");
const { parseListing, scoreListing, buildQuestions, buildNegotiation } = require("../app.js");
const { SCENARIOS, NEIGHBORHOODS } = require("../data.js");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("PASS: " + name);
}

// Build a scorer input the same way the browser does: parse the text,
// take the scenario neighborhood, merge parsed flags.
function inputFromScenario(sc) {
  const p = parseListing(sc.text);
  return {
    rent: p.rent, deposit: p.deposit, bedrooms: p.bedrooms, sqft: p.sqft,
    fees: p.fees, feeDetails: p.feeDetails, photos: p.photos,
    neighborhoodId: sc.neighborhoodId,
    paymentMethod: p.paymentMethod,
    wireRequested: p.wireRequested, giftCardRequested: p.giftCardRequested,
    cryptoRequested: p.cryptoRequested,
    viewingOffered: p.viewingOffered,
    landlordAbroad: p.landlordAbroad, pressure: p.pressure,
    noPhotos: p.noPhotos, stockPhotos: p.stockPhotos,
    writtenLease: p.writtenLease, verifiableLandlord: p.verifiableLandlord,
    currencySymbol: p.currencySymbol, currencyCode: p.currencyCode
  };
}

// ---------- Parser ----------
check("parser extracts rent/deposit/beds from scam text", () => {
  const p = parseListing(SCENARIOS[0].text);
  assert.strictEqual(p.rent, 900);
  assert.strictEqual(p.deposit, 900);
  assert.strictEqual(p.bedrooms, 2);
  assert.strictEqual(p.wireRequested, true);
  assert.strictEqual(p.landlordAbroad, true);
  assert.strictEqual(p.pressure, true);
  assert.strictEqual(p.viewingOffered, false);
});

check("parser extracts rent/deposit/beds/fees from overpriced text", () => {
  const p = parseListing(SCENARIOS[1].text);
  assert.strictEqual(p.rent, 3400);
  assert.strictEqual(p.deposit, 5100);
  assert.strictEqual(p.bedrooms, 1);
  assert.strictEqual(p.sqft, 650);
  assert.strictEqual(p.fees, 400);
  assert.strictEqual(p.photos, 8);
  assert.strictEqual(p.viewingOffered, true);
  assert.strictEqual(p.writtenLease, true);
});

check("parser extracts rent/deposit/beds from fair text", () => {
  const p = parseListing(SCENARIOS[2].text);
  assert.strictEqual(p.rent, 2100);
  assert.strictEqual(p.deposit, 2100);
  assert.strictEqual(p.bedrooms, 1);
  assert.strictEqual(p.photos, 12);
  assert.strictEqual(p.viewingOffered, true);
  assert.strictEqual(p.verifiableLandlord, true);
});

check("parser extracts rent/deposit/fees from hidden-fees text", () => {
  const p = parseListing(SCENARIOS[3].text);
  assert.strictEqual(p.rent, 2900);
  assert.strictEqual(p.deposit, 7000);
  assert.strictEqual(p.bedrooms, 1);
  // $900 admin (keyword first) + $150 application + $150 move-in
  // (amount first): all three, counted once each.
  assert.strictEqual(p.fees, 1200, "expected $1,200 in fees, got " + p.fees);
  assert.strictEqual(p.feeDetails.length, 3, "expected 3 fee details, got " + p.feeDetails);
});

check("parser catches amount-before-keyword fees ($150 move-in fee)", () => {
  const p = parseListing("1 bedroom, $1,200/month, $150 move-in fee, $75 cleaning fee.");
  assert.strictEqual(p.fees, 225, "expected $225 in fees, got " + p.fees);
  assert.strictEqual(p.feeDetails.length, 2);
});

check("parser catches keyword-before-amount fees and never double-counts", () => {
  const p = parseListing("Admin fee $900 plus $150 application fee plus $150 move-in fee.");
  assert.strictEqual(p.fees, 1200, "expected $1,200, got " + p.fees);
  const q = parseListing("Broker fee $500 and $500 broker fee are the same fee twice.");
  // Same $500 mentioned twice in two orders: counted twice (two mentions),
  // but one mention is never counted by both patterns.
  assert.strictEqual(q.fees, 1000);
  const r = parseListing("$200 broker fee");
  assert.strictEqual(r.fees, 200, "one $200 fee must be counted exactly once, got " + r.fees);
  assert.strictEqual(r.feeDetails.length, 1);
});

check("parser handles a free-form custom listing", () => {
  const p = parseListing("Lovely 2-bed flat, $1,850 per month, deposit $1,850, 900 sq ft, 5 photos, viewing on Friday.");
  assert.strictEqual(p.rent, 1850);
  assert.strictEqual(p.deposit, 1850);
  assert.strictEqual(p.bedrooms, 2);
  assert.strictEqual(p.sqft, 900);
  assert.strictEqual(p.photos, 5);
});

check("parser returns nulls for text with no numbers", () => {
  const p = parseListing("Nice apartment near the park, call for details.");
  assert.strictEqual(p.rent, null);
  assert.strictEqual(p.deposit, null);
  assert.strictEqual(p.bedrooms, null);
});

// ---------- Scorer: the 4 scenarios ----------
const results = {};
SCENARIOS.forEach((sc) => { results[sc.id] = scoreListing(inputFromScenario(sc)); });

check("scam scenario scores < 40 with verdict 'Likely scam'", () => {
  const r = results.scam;
  console.log("   scam score:", r.score, "| verdict:", r.verdict, "| red flags:", r.redCount);
  assert.strictEqual(r.score, 10, "expected exactly 10, got " + r.score);
  assert.ok(r.verdict.indexOf("Likely scam") === 0);
  assert.ok(r.redCount >= 3, "expected >= 3 red flags, got " + r.redCount);
});

check("overpriced scenario scores 40-69 with verdict 'Check carefully'", () => {
  const r = results.overpriced;
  console.log("   overpriced score:", r.score, "| verdict:", r.verdict);
  // Deductions -45 (price -25, deposit -12, fees -8) + green credit +10
  // (viewing + lease) = 65.
  assert.strictEqual(r.score, 65, "expected exactly 65, got " + r.score);
  assert.strictEqual(r.verdict, "Check carefully");
  assert.ok(r.priceDiff > 0.30, "expected >30% over median, got " + r.priceDiff);
});

check("fair scenario scores >= 70 with verdict 'Fair deal'", () => {
  const r = results.fair;
  console.log("   fair score:", r.score, "| verdict:", r.verdict);
  // No deductions; green credit +10 (viewing + lease) capped at 100.
  assert.strictEqual(r.score, 100, "expected exactly 100, got " + r.score);
  assert.strictEqual(r.verdict, "Fair deal");
});

check("hidden-fees scenario scores 40-69 and carries a fee flag", () => {
  const r = results["hidden-fees"];
  console.log("   hidden-fees score:", r.score, "| verdict:", r.verdict, "| first-month total:", r.firstMonth);
  // Deductions -45 (below-median -10, deposit -20, fees -15) + green +10 = 65.
  // First month: $2,900 rent + $7,000 deposit + $1,200 fees = $11,100.
  assert.strictEqual(r.score, 65, "expected exactly 65, got " + r.score);
  assert.strictEqual(r.verdict, "Check carefully");
  assert.ok(r.flags.some((f) => /fee/i.test(f.text)), "expected a fee flag");
  assert.strictEqual(r.firstMonth, 11100, "expected first-month $11,100, got " + r.firstMonth);
  assert.ok(r.firstMonth > r.neighborhood.median1Bed * 2, "first-month total should exceed 2x median");
});

// ---------- Green-flag cap (evaluation fix) ----------
check("green flags credit up to +10 and never subtract", () => {
  const base = { rent: 2900, deposit: 2900, bedrooms: 1, fees: 0, neighborhoodId: "queens-astoria" };
  const twoGreen = scoreListing({ ...base, viewingOffered: true, writtenLease: true });
  assert.strictEqual(twoGreen.score, 100, "two green flags on a clean listing: " + twoGreen.score);
  const threeGreen = scoreListing({ ...base, viewingOffered: true, writtenLease: true, verifiableLandlord: true });
  assert.strictEqual(threeGreen.score, 100, "three green flags must not subtract: " + threeGreen.score);
  const greenPts = threeGreen.flags.filter((f) => f.type === "green").reduce((s, f) => s + f.points, 0);
  assert.strictEqual(greenPts, 10, "green flag points shown must total the +10 cap, got " + greenPts);
  // With a deduction, the green credit offsets it: -15 price +10 green = 95.
  const offset = scoreListing({ rent: 3400, deposit: 3400, bedrooms: 1, fees: 0, neighborhoodId: "queens-astoria", viewingOffered: true, writtenLease: true });
  assert.strictEqual(offset.score, 95, "expected 100 - 15 + 10 = 95, got " + offset.score);
});

// ---------- Currency guard (evaluation fix) ----------
check("currency mismatch warns when £ text meets a $ neighborhood", () => {
  const p = parseListing("Lovely 1 bedroom in Camden, £2,100 per month, deposit £2,100, viewing available.");
  assert.strictEqual(p.currencyCode, "GBP");
  const r = scoreListing({ rent: 2100, deposit: 2100, bedrooms: 1, fees: 0, neighborhoodId: "manhattan", viewingOffered: true, writtenLease: true, currencyCode: p.currencyCode });
  assert.strictEqual(r.currencyMismatch, true);
  assert.ok(r.flags.some((f) => /Currency mismatch/.test(f.text)), "expected a currency-mismatch flag");
  assert.ok(buildQuestions(r, { rent: 2100 }).some((q) => /currency/i.test(q)), "expected a currency question");
});

check("currency guard stays silent when currencies match or are unknown", () => {
  const fair = results.fair; // Toronto text says (CAD), neighborhood is CAD
  assert.strictEqual(fair.currencyMismatch, false);
  const bare = scoreListing({ rent: 2100, deposit: 2100, bedrooms: 1, fees: 0, neighborhoodId: "manhattan", currencyCode: null });
  assert.strictEqual(bare.currencyMismatch, false, "bare $ must not raise a mismatch");
});

// ---------- Save & compare ----------
check("saved entries hold the score summary only, never the listing text", () => {
  const { buildSavedEntry, buildCompareRows } = require("../app.js");
  const entry = buildSavedEntry(results["hidden-fees"], inputFromScenario(SCENARIOS[3]));
  assert.strictEqual(entry.score, 65);
  assert.strictEqual(entry.firstMonth, 11100);
  assert.ok(!("text" in entry), "saved entry must not carry listing text");
  assert.ok(JSON.stringify(entry).indexOf("Spacious") === -1, "no pasted listing text in entry");
  const rows = buildCompareRows([
    { id: "a", label: "A", score: 55, verdict: "Check carefully", rent: 2900, firstMonth: 11100, symbol: "$", savedAt: "2026-12-11" },
    { id: "b", label: "B", score: 100, verdict: "Fair deal", rent: 2100, firstMonth: 4200, symbol: "$", savedAt: "2026-12-11" },
    { id: "c", label: "C", score: 10, verdict: "Likely scam", rent: 900, firstMonth: 1800, symbol: "$", savedAt: "2026-12-11" }
  ]);
  assert.deepStrictEqual(rows.map((r) => r.score), [100, 55, 10], "compare rows must be best-score first");
});

check("local store is safe to call without a browser (Node)", () => {
  const { localStore } = require("../app.js");
  const s = localStore();
  assert.deepStrictEqual(s.list(), []);
  const added = s.add({ id: "x", score: 65 });
  assert.strictEqual(added.length, 1, "add must return the stored list");
});

// ---------- Questions + negotiation ----------
check("questions are generated from flags; negotiation message exists for overpriced", () => {
  const over = results.overpriced;
  const q = buildQuestions(over, inputFromScenario(SCENARIOS[1]));
  assert.ok(q.length >= 3, "expected >= 3 questions, got " + q.length);
  const neg = buildNegotiation(over, inputFromScenario(SCENARIOS[1]));
  assert.ok(neg && neg.indexOf("2,625") !== -1 || (neg && /2,6\d\d/.test(neg)), "negotiation should offer near the median, got: " + neg);
  assert.strictEqual(buildNegotiation(results.fair, inputFromScenario(SCENARIOS[2])), null);
});

// ---------- Edge cases ----------
check("empty input does not crash and scores in the check-carefully band", () => {
  const r = scoreListing({ rent: null, deposit: null, bedrooms: null, fees: 0, neighborhoodId: "manhattan" });
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.ok(r.flags.some((f) => /No rent/.test(f.text)));
});

check("absurd rent $1 scores very low (far below median)", () => {
  const r = scoreListing({ rent: 1, deposit: null, bedrooms: 1, fees: 0, neighborhoodId: "manhattan", viewingOffered: null });
  assert.ok(r.score < 70, "expected low score, got " + r.score);
});

check("absurd rent $999,999 scores very low (far above median)", () => {
  const r = scoreListing({ rent: 999999, deposit: null, bedrooms: 1, fees: 0, neighborhoodId: "manhattan", viewingOffered: null });
  assert.ok(r.score < 70, "expected low score, got " + r.score);
});

check("studio (0 bedrooms) uses the 0.85x median factor", () => {
  const r = scoreListing({ rent: 4200, deposit: 4200, bedrooms: 0, fees: 0, neighborhoodId: "manhattan", viewingOffered: true, writtenLease: true });
  // expected = 4900 * 0.85 = 4165; $4200 is within 10% -> no price deduction
  assert.ok(Math.abs(r.priceDiff) < 0.10, "expected within 10%, got " + r.priceDiff);
  assert.ok(r.score >= 70, "expected >= 70, got " + r.score);
});

check("score is always clamped to 0-100", () => {
  const r = scoreListing({ rent: 100, deposit: 100000, bedrooms: 1, fees: 5000, neighborhoodId: "manhattan", wireRequested: true, viewingOffered: false, landlordAbroad: true, pressure: true, noPhotos: true, stockPhotos: true });
  assert.ok(r.score >= 0 && r.score <= 100, "score out of range: " + r.score);
});

check("neighborhood data covers 5 cities and 10+ areas", () => {
  const cities = new Set(NEIGHBORHOODS.map((n) => n.city));
  assert.ok(cities.size >= 5, "expected >= 5 cities, got " + cities.size);
  assert.ok(NEIGHBORHOODS.length >= 10, "expected >= 10 neighborhoods, got " + NEIGHBORHOODS.length);
  NEIGHBORHOODS.forEach((n) => assert.ok(n.median1Bed > 0, n.id + " median missing"));
});

console.log("\nAll " + passed + " logic tests passed.");
