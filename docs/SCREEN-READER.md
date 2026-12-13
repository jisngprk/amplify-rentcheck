# RentCheck — screen-reader check (manual procedure)

Status: **automated audit passes, real screen-reader run NOT done.**
`tests/test_a11y.js` (axe-core, WCAG 2.1 AA + best-practice) passes 8/8
on every page state, and it caught and fixed two real defects in loop 3
(`<p>` inside `<ul id="savedList">`; skip link not moving focus).
But axe cannot judge what a screen reader actually announces — whether
the score reads sensibly, whether the result is found without hunting,
whether the dial's label makes sense out of context. That needs a human
with a screen reader, which this Linux VM does not have: no Orca, no
NVDA, no VoiceOver, no `espeak` (checked 2026-12-11 with `which`).
This document is the procedure for that run — a Park step, ~20 minutes,
on the live URL after deploy (or on localhost before it).

## What the markup already provides (verified by the automated audit)

- Skip link ("Skip to the listing check") is the first Tab stop and
  moves focus to `#checkPanel` (`tabindex="-1"`).
- Score dial: `role="img"` + `aria-label` ("Score 65 out of 100 —
  Check carefully"), updated on every check; the number is also in the
  progressbar (`role="progressbar"`, `aria-valuenow` = score).
- Every input has a `<label>`; every button has an accessible name;
  flags/questions/negotiation text are plain text in the DOM order
  (result → flags → questions → negotiation → save).
- `:focus-visible` outlines on all interactive elements; 390px layout
  has no horizontal overflow.

## NVDA procedure (Windows, free — https://www.nvaccess.org/)

1. Install NVDA, start it, open the live URL in Chrome/Firefox.
2. Press `H` repeatedly to walk the headings — expect: page title,
   "Check a listing", "Your saved checks", "About the numbers".
3. Press `Tab` once — expect NVDA to announce the skip link; press
   `Enter` — focus must land on the check panel (NVDA announces the
   panel label), not stay at the top.
4. Press `B` to walk the buttons — expect all 4 demo buttons named
   ("Too good to be true", "Overpriced but real", "Fair deal",
   "Hidden-fees trap"), then "Check this listing", "Save this check".
5. Activate "Fair deal" (`Enter`), then read the result with
   `NVDA + Down Arrow` (say-all from the result) — expect, in order:
   the score ("Score 100 out of 100 — Fair deal"), the verdict, the
   summary line, the flags, the questions, and no negotiation box
   (fair deal has none).
6. Activate "Too good to be true" — expect the score to read
   "Score 10 out of 100 — Likely scam — walk away" and the red flags
   to be listed; confirm the verdict is announced *before* the long
   flag list, not after.
7. Fill the listing box with the £ test text from `tests/test_ui.js`
   (Camden, £2,100) with the Manhattan neighborhood selected, check
   it — expect the "Currency mismatch" flag to be announced as a flag,
   not buried.
8. Save two checks, then navigate to "Your saved checks" — expect the
   list to read best score first and each row to include the score,
   verdict, rent, and first-month total, plus a "Remove" button.
9. Check the empty state first (fresh profile): the saved list should
   announce "No saved checks yet…" as a list item, not silence.

## VoiceOver procedure (macOS — Cmd+F5; iOS — triple-click side button)

Same walkthrough as NVDA, with VoiceOver keys: `VO + U` (Rotor) to
list headings/links, `VO + Right Arrow` to step through the page in
DOM order, `VO + Space` to activate. Pay special attention to step 5:
VoiceOver should read the dial's `aria-label` as one phrase, not
spell out the SVG internals (the SVG children must stay
`aria-hidden` — they are; if VoiceOver starts reading path data, the
dial markup has regressed).

## Pass / fail checklist

| # | Check | Pass if… |
|---|-------|----------|
| 1 | Skip link | First Tab stop; Enter moves focus to the check panel |
| 2 | Headings | `H` walk gives a sane outline, no skipped levels |
| 3 | Demo buttons | All 4 named clearly; activation announces a result |
| 4 | Score announcement | Score + verdict read as one phrase, before the flags |
| 5 | Flags/questions | Every flag and question reachable in DOM order |
| 6 | Currency warning | Announced as a flag when triggered |
| 7 | Save/compare | Saved rows read score + verdict + rent; Remove works |
| 8 | Empty saved list | "No saved checks yet" announced (not silence) |
| 9 | Server re-check (post-deploy only) | Line announced after the score; Bedrock summary (if on) reads as plain text after the verdict |
| 10 | No SVG noise | Dial internals never read aloud |

Record the result here (date, tool, version, pass/fail per row) and in
`PHASE2-EVAL.md` when the run happens. If any row fails, file it as a
defect with the exact announcement heard — "it sounded wrong" is not
enough to fix from.
