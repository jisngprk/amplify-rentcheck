# RentCheck: a 60-second check before you wire a deposit

## Overview

RentCheck is a single static web page that answers one question: is this
rental listing a fair deal or a trap? You paste the listing text, or fill in
a short form with the rent, deposit, neighborhood and a few details, and the
page gives you a 0–100 Fairness Score with a plain verdict — Fair deal,
Check carefully, or Likely scam, walk away. Under the score, every point is
explained in plain sentences: why the rent is high for the area, why the
deposit is above the norm, which scam flags were found, and what went right.
The page also builds two things you can use at once: a checklist of
questions to ask the landlord, written from the flags found in that listing,
and a short negotiation message you can copy when the rent is above the
neighborhood median.

There is no account, no upload, and no server. The page runs fully in the
browser. Nothing you paste leaves your computer. The scoring is a set of
written rules, not a model: the page says so on screen — "Rule-based check,
not AI — every point is explained" — and the rules live in one function in
`app.js` that anyone can read. That honesty is a design choice, not a
limitation. A renter deciding whether to send thousands of dollars should be
able to see exactly why a tool reached its verdict, and should be able to
argue with it.

Four demo listings load with one click, so a judge or a first-time user can
see the whole range in under a minute: a $900 two-bedroom in Manhattan with
a landlord "abroad" who wants a wire transfer; a $3,400 one-bedroom in
Silver Lake that is real but 36 percent above the area median; a $2,100
one-bedroom in Downtown Toronto that sits close to the median with a viewing
offered and a written lease; and a low-rent listing in Brooklyn that hides a
$7,000 deposit and $1,200 in fees. They score 10, 65, 100 and 65.
The point of the demos is not the numbers themselves. It is that the same
tool, with the same rules, tells those four stories apart — and shows its
work each time.

## Why it matters

Renting is one of the few large purchases where the buyer has almost no
protection at the moment of decision. A deposit of one or two months of rent
is thousands of dollars, and in a tight market the listing often comes with
pressure: decide today, other applicants are waiting, wire the money now or
lose the flat. The person on the other side of that pressure is often new to
the city, new to the country, or starting a job on Monday. They have no
local reference for what a normal rent looks like in that neighborhood, no
sense of what a normal deposit is, and no time to learn. That gap is exactly
what rental scams use.

The numbers behind that gap are not small. Rental fraud reports regularly
describe the same pattern: a home priced far below market, a landlord who
cannot meet in person, payment by wire transfer or gift card, and a deposit
paid for a home the renter never enters. The loss is usually the full
deposit plus the first month of rent, and because wire transfers cannot be
reversed, the money is gone. Even when nothing criminal happens, renters
lose money in quieter ways: a deposit of two or three months instead of one,
admin fees and move-in fees that appear only after the first viewing, a rent
that is 30 percent above the street because the renter had no median to
compare it with. Each of those is a few hundred or a few thousand dollars.
Added across a move, they can be the difference between a deposit that is
returned and one that is not.

Existing tools do not close this gap for a renter in a hurry. Listings sites
show the price but not whether the price is fair. Scam advice exists, but it
is usually a long article the renter reads after the money is gone. City
guides give medians, but they do not read a listing and apply the median to
it. RentCheck sits between those: it takes the listing the renter already
has, compares it with a median for that neighborhood, checks the deposit and
the fees, scans for the specific phrases and conditions that show up in scam
reports, and returns a verdict with reasons in under a minute. The renter
does not need to learn the market first. The tool brings the market to the
listing.

## An aha moment

The moment that shaped the design came from testing the first version of the
scoring. The scam demo scored badly, as expected. But the fair-deal demo
scored 95, and that was wrong in a useful way: a perfect score tells the
user nothing. A tool that says "100, perfect, send the money" is doing the
same thing a pushy listing does — it is asking for trust instead of earning
it. That was the reasoning at the time. An independent evaluation later
found the real mechanism: 95 was not a tuned threshold at all, but a bug —
green flags past a +10 cap were subtracted from the score instead of
credited. The fix credits green flags up to +10 against deductions, so a
clean listing now scores 100 and a listing with problems keeps up to 10
points of credit for what went right. The lesson survived the fix, and it
is now built into the result instead of the number: even a 100 still lists
the checks that passed and the questions worth asking anyway, including
"Will I get a written lease before I pay the deposit?" A check that only
says yes or no is not enough. It has to leave the user more careful than
it found them, even when the answer is good news.

A second aha came from an edge case in testing. A rent of $1 in Manhattan
scored 70 — the bottom of the "Fair deal" band — because the far-below-market
deduction alone was not large enough. A $1 rent is obviously not a fair deal;
it is either a typo or a trap. The fix was to raise that deduction and add a
matching tier for rents more than double the median. Both absurd values now
land in "Check carefully" or below. The broader point stuck: scoring rules
need to be tested at the extremes, not just on realistic listings, because
real listings contain typos, missing zeros, and prices in the wrong currency
— and a tool that calls a $1 flat a fair deal has lost the user's trust
before the real scam even arrives.

## A tip and a resource that helped

The most useful resource was not a library or a framework. It was the habit
of writing the scoring rules as a table before writing any code: one row per
rule, with the condition, the points, and the exact sentence the user would
see. That table became the `scoreListing` function almost line for line, and
it made testing simple — each test could point at one row. When the $1-rent
problem appeared, the fix was a change to one row, not a rewrite. For anyone
building a rules-based tool, I would suggest the same order: write the
sentences first, then the code that produces them. If you cannot write the
sentence, you do not understand the rule yet.

The second useful input was public rent data with dates on it. StreetEasy
medians for New York (October 2026), the ONS Price Index of Private Rents
for London (October 2026), Zumper's national report (November 2026) and
liv.rent's Ontario report (November 2026) all publish the month, the
bedroom count, and the method. That made it possible to label the medians
honestly in the app as "2026 estimates from public listings data" and to
list the sources in the README, instead of presenting rounded numbers as if
they were exact. The data is the weakest part of the app — medians move every
month and a single flat can sit far from its area figure for good reasons —
and the honest label is what makes that weakness acceptable.

## What I learned, and what I would do differently

I learned that the hardest part of a "simple" tool is not the code but the
thresholds. The difference between a helpful check and a misleading one is
rarely a bug; it is a number like 30 versus 40, or a band edge at 70 instead
of 65. Those choices are invisible to the user, which is why they need tests
at the edges and real numbers in the test log, not just a demo that works.
I also learned that a tool for stressed people should have one clear action
per screen. RentCheck has one primary button — "Check this listing" — and
everything else on the page exists to serve that one action or to explain
its result.

If I built it again, I would do three things differently. The first two
are already done in this version, because the evaluation pointed at them.
First, a second currency-safe path: the medians are stored per
neighborhood with a currency, and a renter who pastes a London rent in
pounds against a New York neighborhood used to get a wrong comparison
with no warning. There is now a currency check — a £ listing against a $
neighborhood (or CAD text against a USD neighborhood) raises a warning
and adds a question to ask, without changing the score. Second, a "save
this check" option: results are stored locally in the browser, so a
renter comparing three flats can see the scores side by side instead of
re-checking each one, with an optional Amplify Data sync that stores
only the score summary, never the listing text. Third, I would widen the
median data with a small, dated update process — the medians are a
snapshot from late 2026, and a tool that claims to compare against the
market should say how old its market is. The page now shows a "last
updated: November 2026" date. In December the November figures were
cross-checked against three newer sources; they disagreed with each
other by up to $350 for Manhattan, so no median was changed and the
cross-check is recorded in docs/DATA-REFRESH.md — changing a number on
one source's say-so would be less honest than keeping the snapshot and
showing its date. Fourth, I would add a second opinion: the deployed
version re-scores the listing on a server with the same rules and says
whether it agrees, and saved checks sync per user instead of through a
shared key. Both are built now and off until deploy.

The core check still needs no server. That is the point I would keep:
the core tool is four static files, no dependencies, no network calls
for the check itself, and it costs nothing to run. The optional backend
is an Amplify Data table for saved checks, now owner-scoped so each
user's saved checks belong to their account, plus a Lambda that
re-scores a pasted listing on the server with the same rules and
reports whether it agrees with the page. The rule score is the verdict
on both sides; an optional Bedrock summary, off by default, can add a
plain-language sentence and never changes the score. A renter's safety
check should not depend on an account, a subscription, or a backend
staying up. It should be a page you can open, paste into, and trust
because you can read every rule it used.

## Cost to run

$0 for the core check. Static files only — no backend, no database, no
third-party service, no API key. Hosting on Amplify Hosting or any static
host is the only cost, and the free tier covers a site of this size. The
optional Amplify Data backend for saved checks (AppSync + DynamoDB) also
fits its free tier at demo scale, as does the verification Lambda; the
optional Bedrock summary is off by default and costs nothing until it is
turned on.
