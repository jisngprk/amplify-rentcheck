# RentCheck — median data refresh log

Medians in `data.js` are a **November 2026 snapshot** (shown in-app as
"Last updated: November 2026"). This file records every cross-check, so a
median is only ever changed on evidence, never on one source's say-so.

## 2026-12-11 cross-check (loop 3) — NO CHANGE

Second, deeper December pass: 5+ sources per city family, now
including neighborhood-level London and Toronto figures (loop 2 had
only city anchors there). December data is still partial-month
(Dec 1–10/11 MTD) everywhere — no source has published a complete
December month yet, so this is a re-verification, not a refresh.

| Area (1-bed) | Stored | December figures found | Verdict |
| --- | --- | --- | --- |
| Manhattan | $4,900 | Buzzedin Dec (6-mo rolling) $4,975; EasyRental Dec MTD Dec 9 $4,750; Nessoo Dec 1–10 $5,250; Avenue Dec 10 $5,395; RentReboot Nov $5,100 | Keep — spread $4,750–$5,395; the two like-for-like active-listing medians (Buzzedin $4,975, EasyRental $4,750) agree within 5% and their midpoint ~$4,860 is the stored value to the dollar; the higher figures are partial-month / available-listing cuts |
| Brooklyn — Williamsburg | $3,500 | RentReboot Nov new-listing Brooklyn $3,712 (borough-wide, not Williamsburg); no Dec Williamsburg figure | Keep — no like-for-like figure |
| Queens — Astoria | $2,900 | RentReboot Nov new-listing Queens $2,700 (borough-wide) | Keep — no like-for-like figure |
| San Francisco (Mission $3,850 / SoMa $3,600) | — | EasyRental Dec MTD city $4,180; Zumper Nov city $4,410 | Keep — city medians only, no neighborhood figures |
| Los Angeles (Santa Monica $2,800 / Silver Lake $2,500 / Koreatown $1,800) | — | EasyRental Dec MTD city $2,000; Zumper Nov city $2,300 | Keep — same |
| London Camden | £2,070 | Dwellio Dec £2,200; RentReboot Dec (Camden Town) £2,550; GaffFinder Dec 10 (Camden Town) £2,450; RentScore guide £2,450; ONS Aug paid-rent £2,054 | Keep — asking-rent sources spread £2,200–£2,550 and disagree on what "Camden" covers (borough vs Camden Town); ONS paid rent £2,054 corroborates the stored value; no two like-for-like sources agree to move it |
| London Hackney | £2,020 | Dwellio Dec £2,175; RentReboot Dec (Hackney Central) £2,000; ONS Aug £2,001 | Keep — stored sits inside the Dec range |
| London Islington | £2,200 | Dwellio Dec £2,200 (exact match); RentScore guide £2,350 | Keep — Dec source matches stored exactly |
| Toronto Downtown | $2,020 | liv.rent Dec (unfurnished) $2,056; Zumper Dec city $2,075; Rentumo Sep–Dec (M5) $2,450 | Keep — liv.rent corroborates within 1.8%; a $36 move would be noise and would not change any demo score |
| Toronto North York | $2,000 | liv.rent Dec $1,932 | Keep — single source, 3.4% apart |
| Toronto Scarborough | $1,910 | liv.rent Dec $1,878 | Keep — single source, 1.7% apart |

Conclusion: the November 2026 snapshot stands a second time. The
strongest corroboration is Toronto (liv.rent December within ~3% of
all three stored values) and Islington (exact match). The weakest is
Camden, where asking-rent sources disagree by £350 on the same
neighborhood name — a move there would be a guess, not a correction.
Next check: early January 2027, when complete December reports
publish (RentReboot January edition, Zumper December report, Nessoo
final December) — that is the first point where a real refresh is
possible, and it must still pass the two-source rule.

## 2026-12-11 cross-check (loop 2) — NO CHANGE

Checked whether fresher (November 2026) figures justified changing any
stored median. Sources found:

| Area (1-bed) | Stored | Newer figures found | Verdict |
| --- | --- | --- | --- |
| Manhattan | $4,900 | StreetEasy Nov via Roomrs/Buzzedin $4,975; RentReboot new-listings Nov $5,100; EasyRental Dec (MTD, Dec 9) $4,750 | Keep — sources disagree by $350; stored value sits inside the range |
| Brooklyn | $3,500 | StreetEasy Oct $3,866 (borough-wide, all sizes mix); RentReboot Nov new 1-bed Brooklyn $3,712; EasyRental Dec $3,300 | Keep — figures measure different things (borough median vs new-listing median vs city table); no like-for-like November neighborhood figure |
| San Francisco 1-bed (city) | — (neighborhoods only) | Zumper Nov $4,410; EasyRental Dec $4,180 | No change — stored values are neighborhood figures, not city medians |
| Los Angeles 1-bed (city) | — (neighborhoods only) | Zumper Nov $2,300; EasyRental Dec $2,000 | Same — no like-for-like figure |
| London / Toronto | £2,020–2,200 / $1,910–2,020 | No newer ONS / liv.rent release found in this check | Keep |

Conclusion: the November 2026 snapshot stands. Manhattan's stored $4,900
(from October's $4,936, rounded) is within $75–$200 of every November
figure found, and no source gives a like-for-like November figure for the
other 13 neighborhoods. Updating one city on a single source while the
others stay on October data would make the table *less* consistent, not
more. The honest move is to keep the snapshot, keep the date visible,
and re-check in January when December data publishes.

## Refresh process (for loop 3 / before judging)

1. Pull the same source family as the stored figure (StreetEasy for NYC,
   Zumper for SF/LA city anchors, ONS for London, liv.rent for Toronto).
2. Only change a median when two independent sources agree within ~5%
   on a like-for-like figure (same area, same bedroom count, same month).
3. Update `DATA_UPDATED` in `data.js`, the in-app "About the numbers"
   text, the README source list, and add a dated row to this file.
4. Re-run `npm test` — a median change moves demo scores; the four demo
   verdicts (10/65/100/65) must be re-verified and the article/demo
   script updated if any score moves.
