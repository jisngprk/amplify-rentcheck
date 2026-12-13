# RentCheck — demo script (2:30)

Total: about 2 minutes 30 seconds. One page, four clicks. Open the app
before you start talking.

## 0:00–0:20 — The problem

"Moving to a new city, you find a flat online. The listing says decide
today, other applicants are waiting, wire the deposit now. You have ten
minutes. You do not know the normal rent in that street, the normal deposit,
or whether the listing is real. RentCheck is a 60-second check before you
send the money. Paste the listing, get a score with every point explained —
and it is rules, not AI. The page says so."

Show: the header and the "How it works in 30 seconds" strip.

## 0:20–0:55 — The scam (demo 1)

Click **"Too good to be true"**.

"A $900 two-bedroom in Manhattan. The landlord is abroad, no viewing,
wire transfer, decide today. The page fills the form from the text and
scores it."

Show: the score **10/100 — Likely scam, walk away**, the 5 red flags with
their point deductions, and the first question: "Can I see the apartment
in person before I pay anything?"

Say: "Every point has a reason. Nothing is a black box."

## 0:55–1:25 — The overpriced flat (demo 2)

Click **"Overpriced but real"**.

"This one is real — viewing offered, written lease. But $3,400 in Silver
Lake is 36 percent above the area median, the deposit is a month and a half,
and there is a $400 admin fee."

Show: **65/100 — Check carefully**, then scroll to the negotiation message
and click **Copy message**.

Say: "It writes the message for you: the median, the offer, the one-month
deposit, the viewing. You can send it as-is."

## 1:25–1:50 — The fair deal and the hidden fees (demos 3 and 4)

Click **"Fair deal"**: "$2,100 in Downtown Toronto, near the median,
viewing offered. **100/100 — Fair deal.** Note it still lists questions to
ask — a good result should still leave you careful."

Click **"Hidden-fees trap"**: "Low rent, but a $7,000 deposit and $1,200
in fees. **65/100 — Check carefully.** Look at the first-month
total: $11,100 before you have a key."

## 1:50–2:20 — Paste your own

Clear the form, paste any listing text into the textarea, click **"Find the
numbers in this text"**, then **"Check this listing"**.

Say: "The parser pulls the rent, deposit and bedrooms out of the text.
Anything it misses, you fill in the form. Nothing you paste leaves the
browser — there is no server, no account, no network call. You can save
a check to compare flats side by side — it stays on this device."

## 2:20–2:30 — Close

"RentCheck: paste a listing, check it in under a minute, decide with the
numbers in front of you. It costs $0 to run — four static files at its
core. The medians are 2026 estimates from public listings data, listed in the README, and the
page says so. On the deployed version, a server re-checks the same listing
with the same rules and says whether it agrees. Thank you."

## If something goes wrong live

- A demo button does nothing: reload the page and click again; the demos
  need no network.
- The score looks wrong: read the flag list aloud — the reasons are the
  demo. A wrong reason is a better conversation than a wrong number.
- Asked "is it AI?": no. Say it plainly — written rules, every point
  explained, code in `app.js`, function `scoreListing`.
