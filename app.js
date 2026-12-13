// RentCheck — rule-based rental listing check. No AI, no network calls
// for the check itself. Saved checks stay in localStorage on the device
// unless the optional Amplify Data backend is deployed (see
// amplify-client.js and docs/DEPLOY.md); even then only the score
// summary is stored, never the pasted listing text.
// Every point in the score has a written reason. Scoring is plain rules:
// see scoreListing() below. Browser code is guarded so the same file can
// be loaded in Node for tests (data.js must be loaded first in the browser,
// or required in Node).

(function (root) {
  var DATA = root.RENTCHECK_DATA || null;
  if (!DATA && typeof require === "function") {
    try { DATA = require("./data.js"); } catch (e) { DATA = null; }
  }
  var NEIGHBORHOODS = DATA ? DATA.NEIGHBORHOODS : [];
  var BEDROOM_FACTOR = DATA ? DATA.BEDROOM_FACTOR : { 0: 0.85, 1: 1.0, 2: 1.35, 3: 1.7 };
  var SCENARIOS = DATA ? DATA.SCENARIOS : [];

  function money(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    return "$" + Math.round(n).toLocaleString("en-US");
  }
  function moneySym(sym, n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    return sym + Math.round(n).toLocaleString("en-US");
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function findNeighborhood(id) {
    for (var i = 0; i < NEIGHBORHOODS.length; i++) {
      if (NEIGHBORHOODS[i].id === id) return NEIGHBORHOODS[i];
    }
    return NEIGHBORHOODS[0] || null;
  }

  // ---------- Parser ----------
  // Extracts what it can from pasted listing text. Anything not found
  // stays null so the form values are used instead.
  function parseListing(text) {
    var out = {
      rent: null, deposit: null, bedrooms: null, sqft: null,
      fees: 0, feeDetails: [], photos: null,
      paymentMethod: null, viewingOffered: null,
      landlordAbroad: false, pressure: false, noPhotos: false,
      stockPhotos: false, writtenLease: false, verifiableLandlord: false,
      wireRequested: false, giftCardRequested: false, cryptoRequested: false
    };
    if (!text) return out;
    var t = String(text);
    var low = t.toLowerCase();

    // Rent: "$3,400/month", "rent $2,100", "$900/month" — first $ amount
    // near the word rent/month, else the first $ amount in the text.
    var m = low.match(/rent[^$£\n]{0,40}?[$£]\s?([\d,]+)/) ||
            t.match(/[$£]\s?([\d,]+)\s*(?:\/\s?month|per month|a month|monthly)/i) ||
            t.match(/[$£]\s?([\d,]+)/);
    if (m) out.rent = parseInt(m[1].replace(/,/g, ""), 10);

    // Deposit: "deposit $5,100" / "security deposit $2,100"
    var d = low.match(/(?:security\s+)?deposit[^$£\n]{0,40}?[$£]\s?([\d,]+)/) ||
            t.match(/[$£]\s?([\d,]+)\s*(?:security\s+)?deposit/i) ||
            t.match(/deposit[:\s]*[$£]?\s?([\d,]+)/i);
    if (d) out.deposit = parseInt(d[1].replace(/,/g, ""), 10);

    // Bedrooms: "2 bedroom", "2-bed", "2bd", "1 bedroom"
    var b = low.match(/(\d)\s*(?:bedroom|bed\b|bd\b|-bed)/);
    if (b) out.bedrooms = parseInt(b[1], 10);
    else if (/\bstudio\b/.test(low)) out.bedrooms = 0;

    // Square feet: "650 sq ft", "700 sqft"
    var s = low.match(/([\d,]+)\s*(?:sq\.?\s*ft|sqft)/);
    if (s) out.sqft = parseInt(s[1].replace(/,/g, ""), 10);

    // Currency used in the pasted text. £ fixes GBP; an explicit code
    // (CAD/GBP/USD) fixes the currency; a bare $ is ambiguous (USD or
    // CAD), so its code stays null and no mismatch is claimed.
    var cur = null;
    if (/£/.test(t)) cur = { symbol: "£", code: "GBP" };
    else if (/CAD\b/i.test(t)) cur = { symbol: "$", code: "CAD" };
    else if (/GBP\b/i.test(t)) cur = { symbol: "£", code: "GBP" };
    else if (/USD\b/i.test(t)) cur = { symbol: "$", code: "USD" };
    else if (/\$/.test(t)) cur = { symbol: "$", code: null };
    out.currencySymbol = cur ? cur.symbol : null;
    out.currencyCode = cur ? cur.code : null;

    // Fees: admin / application / move-in fees with amounts, in BOTH
    // orders — "Admin fee $900" (keyword before amount) and
    // "$150 move-in fee" (amount before keyword). Matches are collected
    // with their text spans so the same fee is never counted twice.
    // Amount-first runs FIRST: in "… $150 application fee plus $150
    // move-in fee", the keyword-first pattern would otherwise grab the
    // second $150 for the application fee and leave the move-in fee
    // with no amount (that bug dropped $150 in the hidden-fees demo).
    var feeKeywords = "(?:admin|application|move-in|move in|broker|cleaning)";
    var feePatterns = [
      new RegExp("[$£]\\s?([\\d,]+)\\s*" + feeKeywords + "\\s*(?:fees?)?", "gi"),
      new RegExp(feeKeywords + "\\s*(?:fees?)?[^$£\\n]{0,30}?[$£]\\s?([\\d,]+)", "gi")
    ];
    var feeSpans = [];
    feePatterns.forEach(function (re) {
      var fm;
      while ((fm = re.exec(t)) !== null) {
        var amt = parseInt(fm[1].replace(/,/g, ""), 10);
        var start = fm.index, end = fm.index + fm[0].length;
        var overlap = feeSpans.some(function (s) { return start < s.end && end > s.start; });
        if (overlap) continue;
        feeSpans.push({ start: start, end: end });
        out.fees += amt;
        var kw = fm[0].toLowerCase().match(/admin|application|move-in|move in|broker|cleaning/);
        out.feeDetails.push((kw ? kw[0] : "fee") + " fee " + money(amt));
      }
    });

    // Photos: "12 photos", "8 photos", "no photos"
    if (/no photos/.test(low)) { out.noPhotos = true; out.photos = 0; }
    else {
      var p = low.match(/(\d+)\s*photos?/);
      if (p) out.photos = parseInt(p[1], 10);
    }
    if (/stock photos?/.test(low)) out.stockPhotos = true;

    // Payment method
    if (/wire transfer|wire the|wire money|bank wire/.test(low)) { out.wireRequested = true; out.paymentMethod = "wire transfer"; }
    else if (/gift ?card/.test(low)) { out.giftCardRequested = true; out.paymentMethod = "gift card"; }
    else if (/crypto|bitcoin/.test(low)) { out.cryptoRequested = true; out.paymentMethod = "crypto"; }
    else if (/zelle|venmo|cash app/.test(low)) out.paymentMethod = "payment app";

    // Viewing
    if (/cannot show|can't show|no viewing|not available for viewing|no in-person viewing|cannot show the apartment in person/.test(low)) out.viewingOffered = false;
    else if (/in-person viewing|viewing offered|viewing available|viewing this week|tour available|see (it|the apartment) in person|schedule a viewing/.test(low)) out.viewingOffered = true;

    if (/abroad|out of the country|currently overseas|i am overseas/.test(low)) out.landlordAbroad = true;
    if (/decide today|act (now|fast)|other applicants (are )?waiting|will go fast|hurry|limited time|must decide/.test(low)) out.pressure = true;
    if (/written lease/.test(low)) out.writtenLease = true;
    if (/verifiable|building management office|verify (me|the landlord)|check with the (building|management)/.test(low)) out.verifiableLandlord = true;

    return out;
  }

  // ---------- Scorer ----------
  // Starts at 100, deducts points per rule, adds up to +10 for green flags.
  // Returns { score, verdict, flags: [{type, text, points}], ... }
  function scoreListing(input) {
    var nb = findNeighborhood(input.neighborhoodId);
    var flags = [];
    var score = 100;
    var sym = nb ? nb.symbol : "$";
    var bedrooms = (input.bedrooms === null || input.bedrooms === undefined) ? 1 : input.bedrooms;
    var expected = nb ? nb.median1Bed * (BEDROOM_FACTOR[bedrooms] || 1.0) : null;
    var rent = input.rent;
    var priceDiff = null;

    function deduct(points, type, text) {
      score -= points;
      flags.push({ type: type, points: -points, text: text });
    }
    function credit(points, type, text) {
      score += points;
      flags.push({ type: type, points: points, text: text });
    }

    // (a) Rent vs neighborhood median
    if (rent && expected) {
      priceDiff = (rent - expected) / expected;
      var pct = Math.round(priceDiff * 100);
      if (priceDiff <= -0.40) {
        deduct(40, "red", "Rent is " + Math.abs(pct) + "% below the " + nb.name + " median (" + moneySym(sym, expected) + " for a " + bedrooms + "-bed). Far-below-market rent is a common scam pattern.");
      } else if (priceDiff < -0.10) {
        deduct(10, "amber", "Rent is " + Math.abs(pct) + "% below the " + nb.name + " median (" + moneySym(sym, expected) + "). A good price — check why it is below market.");
      } else if (priceDiff <= 0.10) {
        credit(0, "green", "Rent is within 10% of the " + nb.name + " median (" + moneySym(sym, expected) + "). Fair price for the area.");
      } else if (priceDiff <= 0.30) {
        deduct(15, "amber", "Rent is " + pct + "% above the " + nb.name + " median (" + moneySym(sym, expected) + "). Pricey for the area.");
      } else if (priceDiff <= 1.0) {
        deduct(25, "red", "Rent is " + pct + "% above the " + nb.name + " median (" + moneySym(sym, expected) + "). Well above market — negotiate or walk away.");
      } else {
        deduct(45, "red", "Rent is " + pct + "% above the " + nb.name + " median (" + moneySym(sym, expected) + ") — more than double the area median. Either a data error or a listing to skip.");
      }
    } else {
      flags.push({ type: "info", points: 0, text: "No rent or neighborhood median to compare — enter a rent and pick a neighborhood to price-check the listing." });
    }

    // (b) Deposit vs local norms (1 month is the usual norm)
    if (rent && input.deposit) {
      var months = input.deposit / rent;
      if (months > 2) deduct(20, "red", "Deposit is " + moneySym(sym, input.deposit) + " — " + months.toFixed(1) + " months of rent. More than 2 months is far above the usual 1-month norm.");
      else if (months > 1) deduct(12, "amber", "Deposit is " + moneySym(sym, input.deposit) + " — " + months.toFixed(1) + " months of rent. Above the usual 1-month norm.");
      else credit(0, "green", "Deposit is " + moneySym(sym, input.deposit) + " — about 1 month of rent, in line with the usual norm.");
    }

    // (c) Fees
    if (input.fees && input.fees > 0) {
      if (input.fees >= 500) deduct(15, "red", "Extra fees total " + moneySym(sym, input.fees) + " (" + (input.feeDetails || []).join(", ") + "). Large fees on top of rent and deposit are a hidden-cost trap.");
      else deduct(8, "amber", "Extra fees total " + moneySym(sym, input.fees) + ". Ask for every fee in writing before you pay anything.");
    }

    // (c2) Currency guard: a pasted £ rent compared against a $ median
    // (or CAD text against a USD neighborhood) is a wrong comparison.
    // Warn, don't deduct — the rent itself may be fine in its own currency.
    var currencyMismatch = false;
    if (input.currencyCode && nb && input.currencyCode !== nb.currency) {
      currencyMismatch = true;
      flags.push({ type: "amber", points: 0, text: "Currency mismatch: the listing text uses " + input.currencyCode + " but " + nb.name + " medians are in " + nb.currency + ". Amounts were compared as if they were the same currency — confirm the rent in " + nb.currency + " before deciding." });
    }

    // (d) Scam red flags
    if (input.wireRequested || input.giftCardRequested || input.cryptoRequested) {
      var method = input.paymentMethod || "wire transfer";
      deduct(18, "red", "Payment by " + method + " requested. Wire transfers, gift cards and crypto cannot be reversed — a standard scam payment method.");
    }
    if (input.viewingOffered === false) deduct(12, "red", "No in-person viewing offered. Never pay for a home you have not seen inside.");
    if (input.landlordAbroad) deduct(10, "red", "Landlord says they are abroad and cannot meet. A common cover story in rental scams.");
    if (input.pressure) deduct(10, "red", "Pressure tactics in the listing (\"decide today\" / \"other applicants waiting\"). Real landlords give you time to check.");
    if (input.photos === 0 || input.noPhotos) deduct(10, "red", "No photos of the home. A real listing shows the actual rooms.");
    if (input.stockPhotos) deduct(8, "amber", "Listing mentions stock photos. Ask for live photos or a video walkthrough of the exact unit.");

    // (e) Green flags — credit up to +10 total against deductions.
    // Each flag is worth +5, credited in order; once the +10 cap is
    // reached later flags show +0 and say so. (Before this fix the
    // excess over 10 was SUBTRACTED from the score, so a clean listing
    // with three green flags scored 95 instead of 100. That bug was
    // found by the independent evaluation, 2026-12-11.)
    var greenLeft = 10;
    function greenFlag(text) {
      var pts = Math.min(5, greenLeft);
      greenLeft -= pts;
      score += pts;
      flags.push({ type: "green", points: pts, text: text + (pts < 5 ? " (green-flag credit capped at +10 total)" : "") });
    }
    if (input.viewingOffered === true) greenFlag("In-person viewing offered — you can check the home before paying.");
    if (input.writtenLease) greenFlag("Written lease mentioned — get it in writing before paying.");
    if (input.verifiableLandlord) greenFlag("Landlord can be verified (building management). Check the name matches the lease.");

    score = clamp(Math.round(score), 0, 100);
    var verdict = score >= 70 ? "Fair deal" : (score >= 40 ? "Check carefully" : "Likely scam — walk away");
    var redCount = flags.filter(function (f) { return f.type === "red"; }).length;
    var amberCount = flags.filter(function (f) { return f.type === "amber"; }).length;

    // Hidden-cost estimate: first-month total
    var firstMonth = (rent || 0) + (input.deposit || 0) + (input.fees || 0);

    return {
      score: score, verdict: verdict, flags: flags,
      redCount: redCount, amberCount: amberCount,
      expectedRent: expected ? Math.round(expected) : null,
      priceDiff: priceDiff, firstMonth: firstMonth,
      neighborhood: nb, symbol: sym, bedrooms: bedrooms,
      currencyMismatch: currencyMismatch
    };
  }

  // ---------- Questions + negotiation message ----------
  function buildQuestions(result, input) {
    var q = [];
    if (result.redCount > 0 || result.amberCount > 0) {
      q.push("Can I see the apartment in person before I pay anything?");
      q.push("Can you show ID and proof you own or manage this home?");
    }
    if (input.wireRequested || input.giftCardRequested || input.cryptoRequested) {
      q.push("Can I pay by bank transfer to a named account or by cheque, with a receipt — not by wire, gift card or crypto?");
    }
    if (input.deposit && input.rent && input.deposit > input.rent) {
      q.push("Why is the deposit more than one month of rent? Which law or rule sets that amount?");
    }
    if (input.fees && input.fees > 0) {
      q.push("List every fee in writing: what is each fee for, and is any of it refundable?");
    }
    if (result.priceDiff !== null && result.priceDiff > 0.10) {
      q.push("The rent is above the neighborhood median. What is included — utilities, parking, furniture — that explains the price?");
    }
    if (result.priceDiff !== null && result.priceDiff <= -0.40) {
      q.push("Why is this rent so far below other listings in this neighborhood?");
    }
    if (input.landlordAbroad) q.push("Who holds the keys locally, and who do I call if something breaks?");
    if (input.photos === 0) q.push("Can you send live photos or a video walkthrough of the exact unit, dated today?");
    if (result.currencyMismatch) q.push("Is the rent quoted in " + (result.neighborhood ? result.neighborhood.currency : "the local currency") + ", and what is it in that currency?");
    q.push("Will I get a written lease before I pay the deposit?");
    q.push("What is the move-in date, and what happens to my deposit if I change my mind before signing?");
    return q;
  }

  function buildNegotiation(result, input) {
    if (result.priceDiff === null || result.priceDiff <= 0.10 || !input.rent) return null;
    var nb = result.neighborhood;
    var offer = Math.round((result.expectedRent * 1.05) / 10) * 10;
    return "Hi, thanks for showing the apartment. I checked recent listings in " + nb.name +
      " and the median 1-bedroom rent is around " + moneySym(result.symbol, nb.median1Bed) +
      " (about " + moneySym(result.symbol, result.expectedRent) + " for a " + result.bedrooms +
      "-bed). Your asking rent of " + moneySym(result.symbol, input.rent) +
      " is above that. Would you accept " + moneySym(result.symbol, offer) +
      " per month with a one-month deposit and a written lease? I can decide within 48 hours after an in-person viewing.";
  }

  // ---------- Save & compare ----------
  // Saved checks live in localStorage on this device by default
  // ("rentcheck.saved.v1"). Only the score summary is stored — never
  // the pasted listing text. When the Amplify Data backend is deployed,
  // amplify-client.js swaps this store for a cloud one with the same
  // interface (see docs/DEPLOY.md); the UI code below does not change.
  var SAVE_KEY = "rentcheck.saved.v1";
  var SAVE_MAX = 6;
  var store = null; // set in init(): local store, or cloud store if available
  var lastResult = null;
  var lastInput = null;

  function localStore() {
    function read() {
      try {
        if (typeof localStorage === "undefined") return [];
        var raw = localStorage.getItem(SAVE_KEY);
        var list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch (e) { return []; }
    }
    function write(list) {
      try { if (typeof localStorage !== "undefined") localStorage.setItem(SAVE_KEY, JSON.stringify(list)); } catch (e) { /* storage unavailable: keep in-memory only */ }
      return list;
    }
    return {
      list: read,
      add: function (entry) {
        var list = read();
        list.unshift(entry);
        return write(list.slice(0, SAVE_MAX));
      },
      remove: function (id) { return write(read().filter(function (e) { return e.id !== id; })); },
      clear: function () { return write([]); }
    };
  }

  // One saved check: score summary only, no listing text.
  function buildSavedEntry(result, input) {
    return {
      id: "chk-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36),
      savedAt: new Date().toISOString().slice(0, 10),
      label: (result.neighborhood ? result.neighborhood.name : "Unknown") + " · " + (result.bedrooms === 0 ? "studio" : result.bedrooms + "-bed"),
      rent: input.rent || null, deposit: input.deposit || null, fees: input.fees || 0,
      score: result.score, verdict: result.verdict,
      firstMonth: result.firstMonth, symbol: result.symbol
    };
  }

  // Compare rows: best score first. Pure function, covered by tests.
  function buildCompareRows(saved) {
    return (saved || []).slice().sort(function (a, b) { return b.score - a.score; }).map(function (e) {
      return { id: e.id, label: e.label, score: e.score, verdict: e.verdict,
        rent: e.rent, firstMonth: e.firstMonth, symbol: e.symbol || "$", savedAt: e.savedAt };
    });
  }

  // ---------- Browser UI ----------
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function readForm() {
    var parsed = parseListing(el("listingText").value);
    function num(id, fallback) {
      var v = el(id).value.trim();
      if (v !== "") { var n = parseFloat(v.replace(/,/g, "")); if (!isNaN(n)) return n; }
      return fallback;
    }
    var photosVal = el("photos").value.trim();
    return {
      rent: num("rent", parsed.rent),
      deposit: num("deposit", parsed.deposit),
      bedrooms: num("bedrooms", parsed.bedrooms),
      sqft: num("sqft", parsed.sqft),
      fees: num("fees", parsed.fees || 0),
      feeDetails: parsed.feeDetails,
      photos: photosVal !== "" ? parseInt(photosVal, 10) : parsed.photos,
      neighborhoodId: el("neighborhood").value,
      paymentMethod: el("payment").value === "other" ? (parsed.paymentMethod || "other") : el("payment").value,
      wireRequested: parsed.wireRequested || el("payment").value === "wire",
      giftCardRequested: parsed.giftCardRequested || el("payment").value === "giftcard",
      cryptoRequested: parsed.cryptoRequested || el("payment").value === "crypto",
      viewingOffered: el("viewing").value === "yes" ? true : (el("viewing").value === "no" ? false : parsed.viewingOffered),
      landlordAbroad: parsed.landlordAbroad,
      pressure: parsed.pressure,
      noPhotos: parsed.noPhotos,
      stockPhotos: parsed.stockPhotos,
      writtenLease: parsed.writtenLease || el("lease").checked,
      verifiableLandlord: parsed.verifiableLandlord || el("verifiable").checked,
      currencySymbol: parsed.currencySymbol,
      currencyCode: parsed.currencyCode,
      parsed: parsed
    };
  }

  function render(result, input) {
    lastResult = result;
    lastInput = input;
    var saveBtn = el("saveBtn");
    if (saveBtn) saveBtn.textContent = "Save this check";
    var r = el("result");
    var verdictClass = result.score >= 70 ? "verdict-fair" : (result.score >= 40 ? "verdict-check" : "verdict-scam");
    el("scoreNumber").textContent = result.score + "/100";
    // Score dial (visual hook): semicircle gauge + number, announced to
    // screen readers via aria-label. #scoreNumber stays as a hidden
    // text hook for the automated tests.
    var dial = el("scoreDial");
    var dialFill = el("dialFill");
    if (dial && dialFill) {
      dialFill.setAttribute("stroke-dashoffset", String(100 - result.score));
      dialFill.setAttribute("class", "dial-fill " + verdictClass);
      dial.setAttribute("aria-label", "Score " + result.score + " out of 100 — " + result.verdict);
      el("dialNumber").textContent = String(result.score);
    }
    var barWrap = el("scoreBarWrap");
    if (barWrap) barWrap.setAttribute("aria-valuenow", String(result.score));
    el("scoreBar").style.width = result.score + "%";
    el("scoreBar").className = "score-bar-fill " + verdictClass;
    var v = el("verdict");
    v.textContent = result.verdict;
    v.className = "verdict " + verdictClass;
    el("headerLine").textContent = "This listing scores " + result.score + "/100 — " + result.redCount + " red flag" + (result.redCount === 1 ? "" : "s") + (result.amberCount ? ", " + result.amberCount + " warning" + (result.amberCount === 1 ? "" : "s") : "") + ".";
    el("summaryLine").textContent = result.neighborhood
      ? "Compared with the " + result.neighborhood.name + " median of " + moneySym(result.symbol, result.neighborhood.median1Bed) + " for a 1-bed (" + moneySym(result.symbol, result.expectedRent) + " for a " + result.bedrooms + "-bed). First-month total: " + moneySym(result.symbol, result.firstMonth) + " (rent + deposit + fees)."
      : "";

    var flagsHtml = result.flags.map(function (f) {
      var label = f.type === "red" ? "Red flag" : f.type === "amber" ? "Warning" : f.type === "green" ? "Good sign" : "Note";
      var pts = f.points > 0 ? "+" + f.points : (f.points < 0 ? String(f.points) : "0");
      return '<li class="flag flag-' + f.type + '"><span class="flag-label">' + label + '</span><span class="flag-points">' + pts + ' pts</span><span class="flag-text">' + esc(f.text) + "</span></li>";
    }).join("");
    el("flagsList").innerHTML = flagsHtml;

    var qs = buildQuestions(result, input);
    el("questionsList").innerHTML = qs.map(function (q) {
      return '<li><label><input type="checkbox"> ' + esc(q) + "</label></li>";
    }).join("");

    var neg = buildNegotiation(result, input);
    var negBox = el("negotiationBox");
    if (neg) {
      negBox.style.display = "block";
      el("negotiationText").textContent = neg;
    } else {
      negBox.style.display = "none";
    }
    r.style.display = "block";
    r.scrollIntoView({ behavior: "smooth", block: "start" });
    // Server re-check (cloud only): the deployed Lambda re-scores the
    // same text with the same rules. The browser score is the verdict;
    // this line only reports whether the server agrees. Local store has
    // no verify() — the line stays hidden.
    var serverEl = el("serverCheck");
    if (serverEl) {
      if (store && typeof store.verify === "function") {
        serverEl.style.display = "block";
        serverEl.textContent = "Checking with the server…";
        store.verify(el("listingText").value || "", input.neighborhoodId).then(function (sv) {
          if (!sv) { serverEl.style.display = "none"; return; }
          var agree = sv.score === result.score;
          serverEl.textContent = "Server re-check: " + sv.score + "/100 — " + sv.verdict +
            (agree ? " (agrees with this page)." : " (differs from this page's " + result.score + "/100 — the page score stands).") +
            (sv.aiSummary ? " " + sv.aiSummary : "");
        }).catch(function () { serverEl.style.display = "none"; });
      } else {
        serverEl.style.display = "none";
      }
    }
  }

  // store.list()/add()/remove()/clear() may be sync (localStorage) or
  // async (Amplify Data) — Promise.resolve covers both.
  function renderSaved() {
    var listEl = el("savedList");
    if (!listEl || !store) return;
    Promise.resolve(store.list()).then(function (list) {
      renderSavedRows(buildCompareRows(list || []));
    }).catch(function () { /* keep the previous list on error */ });
  }

  function renderSavedRows(rows) {
    var listEl = el("savedList");
    if (!listEl) return;
    if (!rows.length) {
      listEl.innerHTML = '<li class="hint">No saved checks yet. Check a listing, then save it to compare flats side by side.</li>';
    } else {
      listEl.innerHTML = rows.map(function (r) {
        return "<li>" + esc(r.label) + " — <strong>" + r.score + "/100 · " + esc(r.verdict) + "</strong> · rent " + moneySym(r.symbol, r.rent) + " · first month " + moneySym(r.symbol, r.firstMonth) + ' <button type="button" class="btn-ghost btn-small" data-remove="' + esc(r.id) + '">Remove</button></li>';
      }).join("");
      var btns = listEl.querySelectorAll("[data-remove]");
      for (var i = 0; i < btns.length; i++) {
        btns[i].addEventListener("click", function (ev) {
          Promise.resolve(store.remove(ev.currentTarget.getAttribute("data-remove"))).then(function () { renderSaved(); });
        });
      }
    }
    var clearBtn = el("clearSavedBtn");
    if (clearBtn) clearBtn.style.display = rows.length ? "" : "none";
  }

  // Sign-in panel (shown only after the cloud store activates).
  // Saved checks are owner-scoped, so cloud sync needs a signed-in
  // user; the check itself never does. All auth calls fail closed.
  function wireAuth() {
    var Auth = root.RentCheckAuth;
    var panel = el("authPanel");
    if (!Auth || !panel) return;
    panel.style.display = "block";
    var note = el("authNote");
    function setNote(t) { if (note) note.textContent = t || ""; }
    function refreshUser() {
      Auth.currentUser().then(function (u) {
        if (u.ok) {
          setNote("Signed in as " + u.email + ". Saved checks sync to your account.");
          el("signOutBtn").style.display = "";
        } else {
          setNote("Sign in to sync saved checks across devices.");
          el("signOutBtn").style.display = "none";
        }
      });
    }
    function creds() {
      return { email: el("authEmail").value.trim(), password: el("authPassword").value };
    }
    el("signInBtn").addEventListener("click", function () {
      var c = creds();
      if (!c.email || !c.password) { setNote("Enter your email and password first."); return; }
      Auth.signIn(c.email, c.password).then(function (r) {
        if (r.ok) { setNote("Signed in."); renderSaved(); refreshUser(); }
        else setNote("Sign-in failed: " + r.reason);
      });
    });
    el("signUpBtn").addEventListener("click", function () {
      var c = creds();
      if (!c.email || !c.password) { setNote("Enter an email and a password first."); return; }
      Auth.signUp(c.email, c.password).then(function (r) {
        if (r.ok && r.needsConfirm) {
          el("confirmRow").style.display = "";
          setNote("Account created — enter the confirmation code sent to your email.");
        } else if (r.ok) { setNote("Account created — you can sign in now."); }
        else setNote("Sign-up failed: " + r.reason);
      });
    });
    el("confirmBtn").addEventListener("click", function () {
      var c = creds();
      var code = el("confirmCode").value.trim();
      if (!code) { setNote("Enter the confirmation code first."); return; }
      Auth.confirmSignUp(c.email, code).then(function (r) {
        if (r.ok) {
          el("confirmRow").style.display = "none";
          setNote("Confirmed — you can sign in now.");
        } else setNote("Confirmation failed: " + r.reason);
      });
    });
    el("signOutBtn").addEventListener("click", function () {
      Auth.signOut().then(function () { setNote("Signed out. Saved checks stay on this device."); renderSaved(); refreshUser(); });
    });
    refreshUser();
  }

  function setCloudStatus(text) {
    var s = el("cloudStatus");
    if (s) s.textContent = text;
  }

  function fillFormFromText() {
    var parsed = parseListing(el("listingText").value);
    if (parsed.rent !== null) el("rent").value = parsed.rent;
    if (parsed.deposit !== null) el("deposit").value = parsed.deposit;
    if (parsed.bedrooms !== null) el("bedrooms").value = parsed.bedrooms;
    if (parsed.sqft !== null) el("sqft").value = parsed.sqft;
    if (parsed.fees) el("fees").value = parsed.fees;
    if (parsed.photos !== null) el("photos").value = parsed.photos;
    if (parsed.wireRequested) el("payment").value = "wire";
    else if (parsed.giftCardRequested) el("payment").value = "giftcard";
    else if (parsed.cryptoRequested) el("payment").value = "crypto";
    if (parsed.viewingOffered === true) el("viewing").value = "yes";
    else if (parsed.viewingOffered === false) el("viewing").value = "no";
    if (parsed.writtenLease) el("lease").checked = true;
    if (parsed.verifiableLandlord) el("verifiable").checked = true;
    var found = [];
    if (parsed.rent !== null) found.push("rent " + money(parsed.rent));
    if (parsed.deposit !== null) found.push("deposit " + money(parsed.deposit));
    if (parsed.bedrooms !== null) found.push(parsed.bedrooms + "-bed");
    el("parseNote").textContent = found.length
      ? "Found in your text: " + found.join(" · ") + ". Check the form below and fix anything wrong."
      : "No rent, deposit or bedroom count found in the text — fill in the form below.";
  }

  function loadScenario(id) {
    var sc = null;
    for (var i = 0; i < SCENARIOS.length; i++) if (SCENARIOS[i].id === id) sc = SCENARIOS[i];
    if (!sc) return;
    el("listingText").value = sc.text;
    el("neighborhood").value = sc.neighborhoodId;
    el("rent").value = ""; el("deposit").value = ""; el("bedrooms").value = "";
    el("sqft").value = ""; el("fees").value = ""; el("photos").value = "";
    el("payment").value = "unknown"; el("viewing").value = "unknown";
    el("lease").checked = false; el("verifiable").checked = false;
    fillFormFromText();
    var input = readForm();
    var result = scoreListing(input);
    el("headerLine").textContent = "Demo: " + sc.title + " — this listing scores " + result.score + "/100 (" + result.verdict + ").";
    render(result, input);
  }

  function init() {
    store = localStore();
    setCloudStatus("Saved on this device only — nothing leaves your browser.");
    // Cloud sync (Amplify Data) activates only after the backend is
    // deployed and amplify_outputs.json exists — see docs/DEPLOY.md.
    // Until then the local store above is the whole feature.
    if (root.RentCheckCloud && typeof root.RentCheckCloud.tryEnable === "function") {
      root.RentCheckCloud.tryEnable().then(function (cloud) {
        if (cloud) {
          store = cloud;
          setCloudStatus("Cloud sync on — saved checks stored in Amplify Data (DynamoDB). Only the score summary is stored, never the listing text.");
          renderSaved();
          wireAuth();
        }
      }).catch(function () { /* stay on the local store */ });
    }
    renderSaved();
    var saveBtn = el("saveBtn");
    if (saveBtn) saveBtn.addEventListener("click", function () {
      if (!lastResult || !lastInput) return;
      Promise.resolve(store.add(buildSavedEntry(lastResult, lastInput))).then(function () {
        renderSaved();
        saveBtn.textContent = "Saved";
        setTimeout(function () { saveBtn.textContent = "Save this check"; }, 2000);
      });
    });
    var clearSavedBtn = el("clearSavedBtn");
    if (clearSavedBtn) clearSavedBtn.addEventListener("click", function () {
      Promise.resolve(store.clear()).then(function () { renderSaved(); });
    });
    var sel = el("neighborhood");
    NEIGHBORHOODS.forEach(function (nb) {
      var o = document.createElement("option");
      o.value = nb.id;
      o.textContent = nb.city + " — " + nb.name + " · 1-bed median " + nb.symbol + nb.median1Bed.toLocaleString("en-US") + " " + nb.currency;
      sel.appendChild(o);
    });
    sel.value = "manhattan";
    var scWrap = el("scenarios");
    SCENARIOS.forEach(function (sc) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "scenario-btn";
      b.textContent = sc.title;
      b.addEventListener("click", function () { loadScenario(sc.id); });
      scWrap.appendChild(b);
    });
    el("parseBtn").addEventListener("click", fillFormFromText);
    el("checkBtn").addEventListener("click", function () {
      var input = readForm();
      if (!input.rent && !el("listingText").value.trim()) {
        el("parseNote").textContent = "Paste a listing or enter a monthly rent first.";
        return;
      }
      render(scoreListing(input), input);
    });
    el("copyBtn").addEventListener("click", function () {
      var t = el("negotiationText").textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(t);
      el("copyBtn").textContent = "Copied";
      setTimeout(function () { el("copyBtn").textContent = "Copy message"; }, 2000);
    });
    el("clearBtn").addEventListener("click", function () {
      el("listingText").value = "";
      ["rent", "deposit", "bedrooms", "sqft", "fees", "photos"].forEach(function (id) { el(id).value = ""; });
      el("payment").value = "unknown"; el("viewing").value = "unknown";
      el("lease").checked = false; el("verifiable").checked = false;
      el("result").style.display = "none";
      el("parseNote").textContent = "";
      el("headerLine").textContent = "Paste a listing, check it in under a minute, and decide with the numbers in front of you.";
    });
  }

  root.parseListing = parseListing;
  root.scoreListing = scoreListing;
  root.buildQuestions = buildQuestions;
  root.buildNegotiation = buildNegotiation;
  root.buildSavedEntry = buildSavedEntry;
  root.buildCompareRows = buildCompareRows;
  root.localStore = localStore;
  root.RENTCHECK_DATA = DATA;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parseListing: parseListing, scoreListing: scoreListing, buildQuestions: buildQuestions, buildNegotiation: buildNegotiation, buildSavedEntry: buildSavedEntry, buildCompareRows: buildCompareRows, localStore: localStore, NEIGHBORHOODS: NEIGHBORHOODS, SCENARIOS: SCENARIOS };
  }
})(typeof window !== "undefined" ? window : globalThis);
