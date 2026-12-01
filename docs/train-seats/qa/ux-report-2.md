# Train seat selection (`?mode=seats`) — QA round 3 (300 px scheme, 44 px seats, new motion)

Build under test: `http://localhost:5186/?mode=seats` after the Figma 482:17602 update. Chromium 1148 (phone context, CDP touch, 360 / 375 / 393 / 430 px) and WebKit 2104 (tap only, 360 / 393 px). Source not modified. Scripts: `docs/train-seats/qa/r3/*` (new) and the round-1/2 scripts `docs/train-seats/qa/t*.mjs` (re-run). Screenshots: `docs/train-seats/qa/shots/r3/`.
Console errors and warnings: none in any run (all widths, both engines, reduced motion).

## Summary

| Sev | # | Title |
|-----|---|-------|
| Blocker | none | |
| Major | 1 | A tap that stops a momentum scroll can select the seat below the one touched (click retargeting) |
| Major | 2 | At 360 / 375 px the footer button changes width with the caption, and in Chromium at 360 px it is pushed past its right padding to the screen edge |
| Minor | 3 | Figma renders show different space between legend and scheme than our build (non-Стандарт cars, loading, no seats, booking, taken) |
| Minor | 4 | Hint rail hugs the scheme at 360 px (3 px) and overlaps it at 320 px |
| Polish | 5 | Occupied seats whose chair faces up are drawn facing down in Figma, not in our build |
| Polish | 6 | The footer sum counts through values that are not prices («13 ⃀», «62 ⃀») |

## Bugs

### 1. Major: a fling-stopping tap selects a neighbouring seat

- **URL / steps** (`docs/train-seats/qa/r3/t35b.mjs`, evidence in `r3/click-retarget-evidence.txt`): `http://localhost:5186/?mode=seats&car=standard&debug=0`, width 360 (also seen at 393 in `t35.mjs`). Flick the page up with a quick touch swipe (12 moves of 14 px, 16 ms apart), lift, then tap a seat about 70 ms later while the page is still gliding. Reproduces in about 1 of 20 trials (4 hits in about 90 trials at 360).
- **Expected** (SPEC «Micro-interactions», round-2 decision): a tap that only stops a fling never toggles anything.
- **Actual**: `pointerdown` and `pointerup` land on seat 43, the guard correctly ignores them (a scroll event fired inside the touch), but the browser sends the synthesized `click` to seat 41 because the page moved under the finger:
  `pointerdown@770(43) scroll@782 pointerup@808(43) click@810(41) STATE 41=selected`.
  Seat 41 never saw a pointerdown or pointerup, so its `onClick` "keyboard / screen reader" fallback in `tap.ts` runs and toggles it. The user selects a seat they did not touch.
- **Fix**: keep the fallback for real keyboard or AT clicks only: ignore a `click` with `e.detail !== 0` (pointer clicks have detail 1 or more, keyboard and AT clicks have 0), or share `swallowUntil` between all seats through a module-level timestamp.
- Not testable here: real iOS WKWebView (no CDP touch in WebKit).
- **Screenshot**: none (event log).

### 2. Major: footer button jumps and overflows at 360 / 375 px

- **URL / steps** (`r3/t31.mjs`, `r3/t30.mjs 360`): `?mode=seats&car=standard&debug=0` at 360 px, no selection, then tap seat 5. Same with `car=vipcoupe` and two compartments selected.
- **Expected** (coordinator brief, SPEC «Scroll»): no layout jitter of the footer when the caption changes; button keeps the right padding (16 px) and min-width 148.
- **Actual** (Chromium): with the long caption («Выберите места на схеме», «Купе 4 и 5 · до 12 человек») the price block stays 180 px wide, so the button shrinks to 132.6 px and starts at x 228.1. Its right edge is 360.7, past the 360 px screen (16.7 px beyond its padding): the pill touches the screen edge and is clipped. After one seat is selected it becomes 148 px wide at x 196 (right edge 344). That is a 15 px width change plus a 32 px left-edge move on the first tap, and again on the next caption change. 375 px: same flip, right edge 360.8 instead of 359. 393 and 430 px: button 148 px at a fixed place in every state (checked for all captions). WebKit at 360 / 375: right edge correct (344 / 359) but the width still flips 132.6 to 148.
- Footer height itself is stable (89.4 px at 360 / 375, 76 px at 393 / 430) and the page does not jump (the round-2 fix works).
- **Screenshots**: `shots/r3/360-footer-0.png` (empty state, button against the edge), `shots/r3/360-footer-1.png` (one seat).
- **Fix**: let the price block shrink (`min-width: 0` on it and the `.fade` caption wrapper) so the caption wraps inside its column, and keep the button `flex: none` at 148 px.

### 3. Minor: space above the scheme differs from the new Figma renders

Measured as distance from the bottom of the legend (y 241 in every render) to the top of the scheme or card, same 393 scale (Figma PNGs `lux-2-seats` and `vipcoupe-1` are 383 / 360 px wide exports of 393 frames and were rescaled to 393). Method: `r3/feat2.py`, `r3/trans.py`.

| State | Figma | Our build | Delta |
|-------|-------|-----------|-------|
| Стандарт with note (`standard-2-seats`) | note at +17, scheme at +82 | same | 0 px |
| Люкс (`lux-2-seats`) | 53 | 24 | Figma 29 lower |
| VIP (`vip-2-seats`) | 64 | 24 | Figma 40 lower |
| VIP-купе (`vipcoupe-1`) | 64 | 24 | Figma 40 lower |
| Стандарт no seats (`standard-no-seats`) | 64 (no note) | 24 (no note) | Figma 40 lower |
| Стандарт loading (`standard-loading`) | card at 64, no note | card at 82 (note slot kept, hidden) | ours 18 lower |
| Стандарт booking / taken | scheme at 64, no note | scheme at 82, note shown | ours 18 lower, note extra |

SPEC says «24 below the header when there is no note», and the build follows it, so this is a Figma-vs-SPEC question: probably the Figma frames kept a hidden note slot of varying size. Inside the scheme everything is identical (offsets inside the scheme are 0 px). Screenshots: `shots/r3/side-*.png`, `shots/r3/tri-*.png`.

### 4. Minor: hint rail «Двигайте схему…» at narrow widths

- **Steps** (`r3/g1.mjs`, `shots/r3/hint-360.png`, `shots/r3/hint-320.png`): open at width 360 or 320.
- Geometry: rail text spans x 333.1–346.9 at 360 while the scheme ends at 330, so there is a 3.1 px gap (Figma has none to compare, its 360 export is a scaled 393 frame). At 375 the gap is 7 px, at 393 11 px. At 320 the text starts at 303.1 while the scheme ends at 310, so it overlaps the scheme edge by 7 px. No horizontal overflow at any width (`scrollWidth` equals `clientWidth` at 320, 360, 375, 393, 430).
- **Expected**: the rail never touches the scheme. **Actual**: tight at 360, colliding at 320 (rare device).
- **Fix**: at widths under 375 hide the rail text, or shrink the chevrons and move it 4 px right.

### 5. Polish: occupied seats facing up are drawn facing down in Figma

- Figma renders (also the old v1 ones) draw every occupied seat with the cushion below and the number centred, while free and selected seats in the same row face up. Examples: VIP 25, 26, 33, 34, 37, 38, 45, 46, 16, 15, 12, 11, 8, 7, 4, 3; Люкс 16, 15, 28, 27, 48, 47 (Figma seat 8 px higher than ours). Our build keeps the geometric orientation for every state, which is physically consistent (seats 29 and 30 face up while their neighbours 25 and 26 are shown the other way in Figma).
- Probably a Figma component default; confirm with the designer before changing anything. Screenshots: `shots/r3/zoom-vip-rows.png`, `shots/r3/zoom-lux-rows.png`.

### 6. Polish: the sum counts through non-price values

- Selecting one 150 ⃀ seat in Стандарт (`r3/t30.mjs`): the sum passes 13, 31, 46, 62, 75 … 150 ⃀ over 300 ms (64 distinct values); Люкс 0 to 500 passes 36, 94, 152 … (SwapNumber `step` defaults to 1). Fine for large jumps, odd for one seat. Pass `step={price}` so a one-seat change just swaps and only multi-seat jumps count.

## Fidelity vs the new Figma renders (state by state)

Method: each state rendered at 393 px, compared with the Figma PNG at the same scale; the top block aligns at an exact 54 px offset (Figma status bar). Pixel diff (`shots/r3/diff-standard.png`, `shots/r3/tri-*.png`).

- **Standard, 2 seats**: appbar, wagon row, legend, note (position, height, pink, trailing grey chevron), scheme body (300 px wide, x 46.5–346.5), couplings, 44 px seats, pairs 12 apart, rows 52 apart, WC 117×56, hint position, selected seats 5 and 6: 0 px difference (bounding boxes identical, diff is text anti-aliasing only). Known text differences: «150 ⃀» in ours, «150» in Figma (SPEC conflict, earlier ambiguity 1); hint text about 8 px longer (font metrics).
- **Люкс 2 seats**, **VIP**, **VIP-купе**: scheme geometry, tables 100×20, services 44, WC and the redrawn compartments (262×140, sofa, table, free state with 1 px stroke) match; only the vertical offset from item 3 and the occupied-seat orientation of item 5 differ. VIP-купе compartment edges differ by up to 1 px (selected card 1 px wider on the left, 1 px taller).
- **Loading**: skeleton card 300 px, blocks 44 px, pairs 12 apart, rows 52 apart, symmetric; ours has a shimmer where Figma is flat (expected). Vertical offset see item 3.
- **No seats**: footer text «В этом вагоне мест нет», secondary full-width button and free count «0 из 52» match; vertical offset see item 3.
- **Booking**: spinner centred in the yellow button, caption stays «5 мест» (matches); note present in ours, absent in Figma.
- **Taken**: snackbar position and text match, seat becomes occupied, free count drops by one.
- **Sheet**: unchanged (SPEC wording, rows spaced wider than Figma, see round 1).

## Checked and working

- **Geometry** (`r3/t33.mjs`): all seats 44×44, compartments 262×140, no overlapping hit areas, gaps 12 px between pairs, 8 px (12 px in VIP) between rows; chair art stays inside neighbours' gaps.
- **Tap logic on 44 px seats** (393 / 375 / 360, Chromium; 393, WebKit): vertical pan from a seat or compartment never selects; slow 40 px drag shows press then release without selecting; 7 px move still selects; 12 px or more does not; hold 300 / 900 / 2000 ms selects on release with no context menu or text selection; press then slide 40 px off the seat does nothing; double tap on the same seat selects and deselects; 4 quick taps on an occupied seat replay the shake without a leftover transform; 6 seats tapped back-to-back select 5 and refuse the 6th with no duplicates; 5 taps 60 ms apart at the end of scroll all register at 393; momentum-stop guard: 0 toggles in 15 trials per car at 393 and 375, 0 at 360 except the retarget case of item 1; a tap at least 100 ms after a scroll event selects, one at 40 ms is ignored by design.
- **Limit 5 seats / 2 compartments**: the 6th tap is refused with the shake and one snackbar; spam of 25 taps in 1.5 s keeps one steady toast; deselect then select again works; occupied seats only shake.
- **Booking** (393): button spinner, seats locked, double tap sends one checkout; success «Места забронированы на 15 минут»; seats stay locked after success until a seat is tapped; «Продолжить» after success only re-sends checkout; taken: the last selected seat becomes occupied, free count and sum update, snackbar names the right seat, the last free seat switches to the no-seats footer with «свободных мест больше нет»; fail keeps the selection. Changing car mid-booking leaves no snackbar and no checkout message; a snackbar of the previous car is cleared on car change.
- **Car switching via Debug** (`r3/t32.mjs`, Chromium and WebKit): skeleton for about 600 ms, then the scheme fades in over 160 ms (opacity 0 to 1, no fade on first paint, none on seat taps, none on scenario normal at load); the skeleton card and the scheme sit at the same y so nothing jumps; the note slot stays reserved while a Стандарт car loads (note fades in with the scheme); five switches in 400 ms end on the right car without a leftover skeleton.
- **Motion**: pop is scale 1 to 1.06 at 40 % to 1 in 200 ms with per-keyframe easing; shake is 0, −3, +3, −2, +2, 0 px in 240 ms; press scale 0.92 in 100 ms, release 240 ms; caption cross-fade 160 ms (old and new text overlap, ghost fades out; footer rectangle constant to 0.01 px at 393); sum counts in place for about 300 ms ease-out and ends exactly on the value; tabular digits, button x, y and width constant at 393 and 430.
- **Reduced motion** (`reducedMotion: 'reduce'`): no WAAPI transform animations at all (no pop, no shake, no press scale; press transition is opacity only); scheme fade, caption cross-fade and note fade remain; the sum swaps at once (one distinct frame per value).
- **Sheet, Debug, hint, sticky legend, scroll lock** (regression pass): unchanged and working. The hint fades after 24 px of scroll and does not return; the hairline appears only when the legend is stuck.
- **Widths** (`r3/g1.mjs`): no horizontal overflow at 320, 360, 375, 393, 430; scheme centred (x 30 at 360, 46.5 at 393, 65 at 430).
- **WebKit vs Chromium**: same selection, limit, booking, sheet and motion results; the only difference is item 2 (button position at 360 / 375).

## Notes for the developer (not bugs)

- Dev-mode double work: each caption change starts two ghost fades (`CrossFade` `Ghost` effect runs twice under React StrictMode). Harmless visually, check it is dev-only.
- Taps within 120 ms after a scroll event are ignored by design; at 360 px a genuine tap shortly after a fling that has already ended (more than 120 ms after the last scroll event) selects normally.
