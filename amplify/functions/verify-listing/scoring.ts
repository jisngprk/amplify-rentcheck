// Server-side scorer for the verify-listing Lambda.
// Mirrors the browser rules in app.js (scoreListing + parseListing) so a
// pasted listing can be re-scored on the server and the two verdicts
// compared. The rule score is always the verdict; the optional Bedrock
// summary (handler.ts) is explanation only and never changes the score.
//
// Medians mirror data.js (November 2026 snapshot). If data.js changes,
// update this table too — tests/test_server_parity.js checks the four
// demo scenarios score identically in both places.
export const MEDIANS: Record<string, { name: string; median1Bed: number; currency: string; symbol: string }> = {
  manhattan: { name: "Manhattan", median1Bed: 4900, currency: "USD", symbol: "$" },
  "brooklyn-williamsburg": { name: "Brooklyn — Williamsburg", median1Bed: 3500, currency: "USD", symbol: "$" },
  "queens-astoria": { name: "Queens — Astoria", median1Bed: 2900, currency: "USD", symbol: "$" },
  "sf-mission": { name: "Mission District", median1Bed: 3850, currency: "USD", symbol: "$" },
  "sf-soma": { name: "SoMa", median1Bed: 3600, currency: "USD", symbol: "$" },
  "la-santa-monica": { name: "Santa Monica", median1Bed: 2800, currency: "USD", symbol: "$" },
  "la-silver-lake": { name: "Silver Lake", median1Bed: 2500, currency: "USD", symbol: "$" },
  "la-koreatown": { name: "Koreatown", median1Bed: 1800, currency: "USD", symbol: "$" },
  "london-camden": { name: "Camden", median1Bed: 2070, currency: "GBP", symbol: "£" },
  "london-hackney": { name: "Hackney", median1Bed: 2020, currency: "GBP", symbol: "£" },
  "london-islington": { name: "Islington", median1Bed: 2200, currency: "GBP", symbol: "£" },
  "toronto-downtown": { name: "Downtown Toronto", median1Bed: 2020, currency: "CAD", symbol: "$" },
  "toronto-north-york": { name: "North York", median1Bed: 2000, currency: "CAD", symbol: "$" },
  "toronto-scarborough": { name: "Scarborough", median1Bed: 1910, currency: "CAD", symbol: "$" },
};

const BEDROOM_FACTOR: Record<number, number> = { 0: 0.85, 1: 1.0, 2: 1.35, 3: 1.7 };

export interface ParsedListing {
  rent: number | null;
  deposit: number | null;
  bedrooms: number | null;
  fees: number;
  photos: number | null;
  wireRequested: boolean;
  giftCardRequested: boolean;
  cryptoRequested: boolean;
  viewingOffered: boolean | null;
  landlordAbroad: boolean;
  pressure: boolean;
  noPhotos: boolean;
  stockPhotos: boolean;
  writtenLease: boolean;
  verifiableLandlord: boolean;
  currencyCode: string | null;
}

// Compact port of parseListing() in app.js — same regexes, same order.
export function parseListingServer(text: string): ParsedListing {
  const out: ParsedListing = {
    rent: null, deposit: null, bedrooms: null, fees: 0, photos: null,
    wireRequested: false, giftCardRequested: false, cryptoRequested: false,
    viewingOffered: null, landlordAbroad: false, pressure: false,
    noPhotos: false, stockPhotos: false, writtenLease: false,
    verifiableLandlord: false, currencyCode: null,
  };
  if (!text) return out;
  const t = String(text);
  const low = t.toLowerCase();

  const m = low.match(/rent[^$£\n]{0,40}?[$£]\s?([\d,]+)/) ||
    t.match(/[$£]\s?([\d,]+)\s*(?:\/\s?month|per month|a month|monthly)/i) ||
    t.match(/[$£]\s?([\d,]+)/);
  if (m) out.rent = parseInt(m[1].replace(/,/g, ""), 10);

  const d = low.match(/(?:security\s+)?deposit[^$£\n]{0,40}?[$£]\s?([\d,]+)/) ||
    t.match(/[$£]\s?([\d,]+)\s*(?:security\s+)?deposit/i) ||
    t.match(/deposit[:\s]*[$£]?\s?([\d,]+)/i);
  if (d) out.deposit = parseInt(d[1].replace(/,/g, ""), 10);

  const b = low.match(/(\d)\s*(?:bedroom|bed\b|bd\b|-bed)/);
  if (b) out.bedrooms = parseInt(b[1], 10);
  else if (/\bstudio\b/.test(low)) out.bedrooms = 0;

  if (/£/.test(t)) out.currencyCode = "GBP";
  else if (/CAD\b/i.test(t)) out.currencyCode = "CAD";
  else if (/GBP\b/i.test(t)) out.currencyCode = "GBP";
  else if (/USD\b/i.test(t)) out.currencyCode = "USD";

  const feeKeywords = "(?:admin|application|move-in|move in|broker|cleaning)";
  const feePatterns = [
    new RegExp("[$£]\\s?([\\d,]+)\\s*" + feeKeywords + "\\s*(?:fees?)?", "gi"),
    new RegExp(feeKeywords + "\\s*(?:fees?)?[^$£\\n]{0,30}?[$£]\\s?([\\d,]+)", "gi"),
  ];
  const feeSpans: { start: number; end: number }[] = [];
  for (const re of feePatterns) {
    let fm: RegExpExecArray | null;
    while ((fm = re.exec(t)) !== null) {
      const amt = parseInt(fm[1].replace(/,/g, ""), 10);
      const start = fm.index, end = fm.index + fm[0].length;
      if (feeSpans.some((s) => start < s.end && end > s.start)) continue;
      feeSpans.push({ start, end });
      out.fees += amt;
    }
  }

  if (/no photos/.test(low)) { out.noPhotos = true; out.photos = 0; }
  else {
    const p = low.match(/(\d+)\s*photos?/);
    if (p) out.photos = parseInt(p[1], 10);
  }
  if (/stock photos?/.test(low)) out.stockPhotos = true;

  if (/wire transfer|wire the|wire money|bank wire/.test(low)) out.wireRequested = true;
  else if (/gift ?card/.test(low)) out.giftCardRequested = true;
  else if (/crypto|bitcoin/.test(low)) out.cryptoRequested = true;

  if (/cannot show|can't show|no viewing|not available for viewing|no in-person viewing|cannot show the apartment in person/.test(low)) out.viewingOffered = false;
  else if (/in-person viewing|viewing offered|viewing available|viewing this week|tour available|see (it|the apartment) in person|schedule a viewing/.test(low)) out.viewingOffered = true;

  if (/abroad|out of the country|currently overseas|i am overseas/.test(low)) out.landlordAbroad = true;
  if (/decide today|act (now|fast)|other applicants (are )?waiting|will go fast|hurry|limited time|must decide/.test(low)) out.pressure = true;
  if (/written lease/.test(low)) out.writtenLease = true;
  if (/verifiable|building management office|verify (me|the landlord)|check with the (building|management)/.test(low)) out.verifiableLandlord = true;

  return out;
}

export interface ServerScore {
  score: number;
  verdict: string;
  redCount: number;
  amberCount: number;
  firstMonth: number;
  expectedRent: number | null;
  summary: string;
}

// Same thresholds and point values as scoreListing() in app.js.
export function scoreServer(parsed: ParsedListing, neighborhoodId: string): ServerScore {
  const nb = MEDIANS[neighborhoodId] || MEDIANS["manhattan"];
  const bedrooms = parsed.bedrooms === null || parsed.bedrooms === undefined ? 1 : parsed.bedrooms;
  const expected = nb.median1Bed * (BEDROOM_FACTOR[bedrooms] || 1.0);
  let score = 100;
  let red = 0;
  let amber = 0;

  if (parsed.rent) {
    const diff = (parsed.rent - expected) / expected;
    if (diff <= -0.4) { score -= 40; red++; }
    else if (diff < -0.1) { score -= 10; amber++; }
    else if (diff <= 0.1) { /* fair, no change */ }
    else if (diff <= 0.3) { score -= 15; amber++; }
    else if (diff <= 1.0) { score -= 25; red++; }
    else { score -= 45; red++; }
  }
  if (parsed.rent && parsed.deposit) {
    const months = parsed.deposit / parsed.rent;
    if (months > 2) { score -= 20; red++; }
    else if (months > 1) { score -= 12; amber++; }
  }
  if (parsed.fees > 0) {
    if (parsed.fees >= 500) { score -= 15; red++; }
    else { score -= 8; amber++; }
  }
  if (parsed.currencyCode && parsed.currencyCode !== nb.currency) amber++; // mismatch: warn, don't deduct
  if (parsed.wireRequested || parsed.giftCardRequested || parsed.cryptoRequested) { score -= 18; red++; }
  if (parsed.viewingOffered === false) { score -= 12; red++; }
  if (parsed.landlordAbroad) { score -= 10; red++; }
  if (parsed.pressure) { score -= 10; red++; }
  if (parsed.photos === 0 || parsed.noPhotos) { score -= 10; red++; }
  if (parsed.stockPhotos) { score -= 8; amber++; }

  let greenLeft = 10;
  const green = () => { const pts = Math.min(5, greenLeft); greenLeft -= pts; score += pts; };
  if (parsed.viewingOffered === true) green();
  if (parsed.writtenLease) green();
  if (parsed.verifiableLandlord) green();

  score = Math.max(0, Math.min(100, Math.round(score)));
  const verdict = score >= 70 ? "Fair deal" : score >= 40 ? "Check carefully" : "Likely scam — walk away";
  const firstMonth = (parsed.rent || 0) + (parsed.deposit || 0) + (parsed.fees || 0);
  const summary = `Server re-check: ${score}/100 — ${verdict}. ` +
    `${red} red flag${red === 1 ? "" : "s"}, ${amber} warning${amber === 1 ? "" : "s"}. ` +
    `Expected rent for a ${bedrooms}-bed in ${nb.name} is about ${nb.symbol}${Math.round(expected).toLocaleString("en-US")}; ` +
    `first-month total ${nb.symbol}${firstMonth.toLocaleString("en-US")}.`;
  return { score, verdict, redCount: red, amberCount: amber, firstMonth, expectedRent: Math.round(expected), summary };
}
