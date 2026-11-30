# Train seat selection (`?mode=seats`) — QA report

Build under test: dev server `http://localhost:5186/?mode=seats`, Chromium 1148 (phone context 393×852 @3x, touch, CDP touch pan) and WebKit 2104 (touch tap only).
Source not modified. Test scripts: `docs/train-seats/qa/t*.mjs` (+ `lib.mjs`). Screenshots: `docs/train-seats/qa/shots/`.
Console errors/warnings: **none** in any scenario, car, reduced-motion mode, WebKit or desktop frame.
Overall: the screen is very close to the Figma renders (side-by-sides: `shots/side-*.png`) and the core logic is solid. No Blocker found.

## Bugs (ordered by severity)

| # | Sev | Title | Repro (URL + actions) | Expected | Actual | Screenshot |
|---|-----|-------|-----------------------|----------|--------|------------|
| 1 | Major | A tap that stops a momentum scroll toggles the seat under the finger | `?mode=seats&car=vipcoupe`. Touch-swipe up fast (flick), then within ~100 ms tap a compartment while the page is still gliding (CDP script `t18c.mjs`: 4/5 taps had momentum, 5/5 changed the selection; events were pointerdown, pointerup, click) | SPEC «Micro-interactions»: never an accidental selection while scrolling; a tap that only stops the fling must not select | The `pointerup` tap logic in `tap.ts` has no «was the scroller moving» guard, so the stopping tap selects/deselects a seat or compartment. Emulation only: real iOS WKWebView may suppress it, but Android Chrome probably will not. Fix: record `scrollTop` and time of the last scroll event, ignore the tap if the scroller scrolled in the last ~100 ms before `pointerdown` | `shots/` none (event log in `t18c.mjs` output) |
| 2 | Major | Keyboard focus moves seats under the footer | `?mode=seats&car=standard`, press Tab repeatedly (`t11b.mjs`) | The focused seat is fully visible (SPEC Accessibility basics / Scroll: footer must not cover content) | Browser only scrolls the focused seat into the scroller viewport, not above the fixed footer or under the sticky appbar+legend: focused seats 38, 37, 17, 18 (y 768–808) and 36, 35, 19 (y 812–852) sit behind the footer (top 776). Fix: `scroll-padding-bottom: var(--footer-h)` and `scroll-padding-top: calc(var(--bar-h) + 44px)` on `.scroller` | `shots/82-focus-fwd.png` |
| 3 | Major | At 360 px width «мест свободно» is cut off and the footer caption wraps | Phone width 360 (Android baseline): `?mode=seats&car=standard` (`t9.mjs`) | Wagon row fits (columns `min-width:0` + `nowrap`); footer one-liner | At 360 the text is clipped by the screen edge («мест свободн»); at 375 it overflows the 16 px padding (scrollWidth greater than clientWidth). At 360 «Выберите места на схеме» wraps to 2 lines, so the footer grows to about 100 px. 393 is fine | `shots/70-w360.png` |
| 4 | Major (low reachability) | A booking in flight is not cancelled when the car or scenario changes | `?mode=seats&car=lux&booking=success&ms=3000`: select 5, 6, tap «Продолжить», then within 3 s Debug → «VIP» (or «Нет мест»). Same with `booking=taken` | Booking result must belong to the screen it was started on; SPEC «seats locked during booking» | The timer in `book()` is never invalidated: after 3 s a success snackbar «Места забронированы на 15 минут» and the `{type:'cta',action:'checkout'}` bridge message fire for a car and selection that no longer exist (VIP, 0 seats). With `taken`: «Место 6 уже купили» appears and seat 6 is marked taken in the old car. Reachable only via Debug, but checkout firing with an empty selection is a real race. Fix: a booking token that `changeCar`/scenario change bumps | `shots/60-midbooking-success.png`, `60-midbooking-taken.png` |
| 5 | Minor | Loading skeleton: 3rd and 4th columns overlap, grid off-centre | `?mode=seats&scenario=loading` (`t7.mjs`) | `figma/standard-loading.png`: two pairs of 40 px blocks, 24 px between pairs, symmetric in the white card | `margin-left:24px` on the 3rd item does not move the 4th column. Blocks 3 and 4 are at x 212.5 and 236.5 (width 40), so they overlap by 16 px (they render as one fat block); left margin 16 vs right 24. Fix: use `grid-template-columns: 40px 40px 40px 40px` with `column-gap` and `justify-content` per pair, or two 2-column groups | `shots/50-_scenario_loading.png`, `shots/side-standard-loading.png` |
| 6 | Minor | Non-refundable note is shown in Loading and No-seats states | `?mode=seats&scenario=loading` and `&scenario=noseats` | `figma/standard-loading.png` and `standard-no-seats.png` have no note (scheme starts about 47 px higher). SPEC does not say | Note is rendered in both | `shots/50-_scenario_noseats.png` |
| 7 | Minor | Rapid car switching cuts the skeleton short | Debug → Люкс, 350 ms later → VIP (`t8.mjs` part C) | Skeleton about 600 ms for every car change (SPEC «Logic») | The first car's timer is not cleared, so VIP's skeleton disappears about 250 ms after the VIP tap (measured 408 ms after, not 600). Fix: clear the previous `carLoading` timer in `changeCar` | n/a (timeline in `t8.mjs` output) |
| 8 | Minor | Tapping the non-refundable note during the sheet exit animation does nothing | Open sheet, Esc or «Понятно», tap the note again within about 450 ms (`t5c.mjs`) | Sheet re-opens (interruptible UI) | Tap is swallowed for about 0.4 s (backdrop still on top, state still closing). Waiting 450 ms or more works | n/a |
| 9 | Minor | After a successful booking the button and seats unlock at once | `?mode=seats&booking=success&ms=1000`, select 5, «Продолжить», wait, tap «Продолжить» again (`t13.mjs`) | Not specified; a second tap after success should not send a second checkout | The button is active again and a second booking sends a second `cta checkout` message (2 messages), seats stay selectable while the app is navigating | n/a |
| 10 | Minor | «Выбрать другой вагон» can lead to the same car | `?mode=seats&scenario=noseats&car=lux` and press the button (`t8.mjs` D). Also a naturally sold-out Люкс | Moves to another car | The prototype hard-codes Люкс, so in Люкс it just reloads Люкс (skeleton and a fresh «37 из 51»). A dead end for a user | n/a |
| 11 | Minor | Identical limit snackbars pile up; a 3+ stack covers the legend top | Select 5 seats, keep tapping a 6th every about 1.6 s. Or 4 failed bookings in a row with `booking=fail&ms=300` (`t19.mjs`) | One message at a time, or the older one replaced | Each throttle window adds another identical snackbar (2 at once in my run; 4 stacked for fail). The 4-stack bottom edge is below the legend's top edge. Last one gone after about 6.3 s. Suggest dedupe by title | `shots/96-stacked-fails.png`, `shots/30-limit-toast.png` |
| 12 | Minor | Debug panel: `ms=` other than 1000/3000 selects nothing | `?mode=seats&ms=1500`, open Debug | One radio checked | Neither «1 с» nor «3 с» is checked, although the delay is 1500 | n/a |
| 13 | Polish | Sheet: copy and rhythm differ from the Figma render | Open the note sheet (`figma/nonrefundable-sheet.png`) | Figma row 1: «Билеты в вагонах типа «Стандарт» нельзя вернуть или обменять», rows packed about 18 px apart, icons smaller | Impl follows SPEC text «Билеты в «Стандарт»…» (4 rows, as SPEC asks); rows are about 26 px apart, icons look larger. See Ambiguities | `shots/40-sheet.png` |
| 14 | Polish | «Занято» number contrast about 2:1 | Any car | Disabled look per SPEC tokens | `--control-text-disabled` rgb(177,179,181) on rgb(245,245,247). Matches tokens, but poor contrast | `shots/20-vip-end.png` |
| 15 | Polish | Seat a11y: state announced twice | Screen reader on a selected seat | One state | `aria-label="Место 5, выбрано"` plus `aria-pressed="true"` gives «выбрано, нажата». SPEC asks for exactly this, so flag only | n/a |
| 16 | Polish | «Taken» message says «выберите другое» when nothing is left | `?mode=seats&car=vipcoupe&booking=taken&ms=300`, take Купе 5 then Купе 4 | Different copy when the car is now sold out | The snackbar «Купе 4 уже купили — выберите другое» appears together with «В этом вагоне мест нет» | `shots/61-all-taken.png` |
| 17 | Polish | Silent selection reset on car/scenario change | Select 5, 6 in Люкс, Debug → VIP | Sensible (numbers differ per car); report | Selection is cleared with no feedback; going back to the first car does not restore it. Per-car `taken` seats are kept. Scenario Loading/No-seats also clears the selection | n/a |
| 18 | Polish | No hover state on seats (desktop frame) | Desktop 1280 wide, hover seat 7 | Optional | Colour unchanged on hover; cursor is pointer | `shots/95-desktop.png` |
| 19 | Polish | Debug: a tap outside the open panel also reaches the seat | Open Debug, tap seat 7 | Panel closes only | Panel closes and seat 7 is selected (dev-only) | n/a |

## What works (verified)

- **Cars** (touch taps, `t1.mjs`): initial headers and counts correct for all four: 46 из 52, 37 из 51, 12 из 48, 2 из 6 («купе свободно»). Occupied lists match the Figma renders. Free seats stay selectable, occupied stay not.
- **Totals and captions**: «150 ⃀ · 1 место», «300 ⃀ · 2 места», 5 → «750 ⃀ · 5 мест»; Люкс/VIP «1 000 ⃀ · 2 места: 5, 6» sorted ascending regardless of tap order («1, 2, 3, 5, 6»); VIP-купе «6 000 ⃀ · Купе 5 · до 6 человек», «12 000 ⃀ · Купе 4 и 5 · до 12 человек». Thousands use a plain space and U+20C0. Empty caption «Выберите места на схеме» / «Выберите купе», button disabled. Screen readers get «1 000 сом» (visual number is aria-hidden).
- **Limit**: 6th seat / 3rd compartment is refused, selection unchanged, snackbar «Можно выбрать не больше 5 мест» (and 2 купе), shake plays on each refused tap (3 quick taps = 3 shakes), deselect then select again works (`t3.mjs`).
- **Occupied seats**: selection never changes (touch, mouse, Enter), feedback shake only, no snackbar.
- **Booking**: loading button (`aria-busy`, label «Бронируем»), seats and a second «Продолжить» tap ignored during booking (1 snackbar, 1 cta message). Success: snackbar «Места/Место забронированы на 15 минут», plural right, `haptic success` and `cta checkout` bridge messages. Taken: last selected seat becomes occupied and deselected, free count drops (46 → 45, 37 → 36, 2 → 1), totals recomputed, snackbar names the right seat/compartment, shake. Fail: «Не получилось забронировать место / Попробуйте ещё раз», selection kept. Natural sold-out (0 из 6) switches the footer to the no-seats bar. Matches `figma/standard-taken.png`.
- **No seats / Loading / switching**: no-seats footer «В этом вагоне мест нет» + «Выбрать другой вагон» (Standard → Люкс), «0 из 52»; loading skeleton with footer «0 ⃀» disabled, taps on skeleton ignored; car switch shows skeleton then scheme and scrolls to top; no height jump (scheme height is reserved).
- **Sheet**: opens from the note (touch and Enter); closes by «Понятно», backdrop tap, Esc, swipe down on header and on content; background scroll is locked (pan on backdrop does not scroll); Tab cycles only «Закрыть» and «Понятно» (focus trap); `aria-modal`; focus returns to the note; reopen works (after the exit animation).
- **Scroll**: hairline opacity 0 at top, 1 once stuck, back to 0 at top; hint opacity 1 → 0 after 24 px and does not return after scrolling back; at the end of scroll the scheme bottom is at 752 and footer top at 776 for all four cars (24 px clear, last row/WC visible); footer shadow dropped at the end; footer height constant (76) while selecting, so no layout jump; snackbar appearing causes zero scroll/layout shift.
- **Pan vs tap (CDP touch)**: vertical pan starting on a seat or a compartment scrolls and does not toggle; 30 px slow pan, 12 px move, horizontal drag: no toggle; tap with 5 px and 7 px of movement toggles; mouse drag over seat does not toggle; double tap = select + deselect; no text selection, no tap highlight, `touch-action: manipulation`.
- **Snackbars**: positioned under the appbar as in the Figma taken render; auto-dismiss in about 6 s.
- **Debug panel**: every control works (car, scenario, outcome, delay, note switch); it mirrors `car`, `scenario`, `booking`, `ms=1000|3000`, `note=0` on open; `debug=0` hides it; unknown param values fall back to defaults; `?note=0` removes the note. Panel stays open when switching cars.
- **Accessibility basics**: seat `aria-label` «Место 5, свободно», `aria-pressed`, occupied `aria-disabled` and still focusable; visible 2 px black focus outline; Tab order is the reading order (appbar, note, rows); no unnamed buttons; live regions for price, free count, caption.
- **Reduced motion** (`reducedMotion: 'reduce'`): press scale gone (transform none, opacity transition only), no pop animation, colours still change; skeleton uses «breathe» instead of «sweep». With motion allowed: press 0.92 in 100 ms, pop 1 → 1.06 → 1 in 200 ms, shake ±3 px in 240 ms.
- **Bridge**: haptics light/soft/error/success posted to the stubbed `webkit.messageHandlers.mbank`; Back posts `{type:'back'}` in-app and `history.back()` otherwise.
- **WebKit**: same selection, limit, taken-booking, sheet and scroll results; no visual differences spotted (`shots/90–94-webkit-*.png`). Limits: no CDP touch panning or fling testing in WebKit.
- **Visual vs Figma** (`shots/side-*.png`, left Figma, right impl at 393): appbar, wagon row, legend, note, scheme geometry, seats, hint, tables, WC, services, footer all line up within 1–3 px. Occupied/selected colours and the sheet match.

## SPEC ambiguities hit

1. **Wagon price sign**: SPEC says «150 ⃀» in the wagon row; the Figma renders show «150» (and «6 000») without the sign, while the footer shows «300 ⃀». Impl follows SPEC.
2. **Sheet copy**: SPEC says «Билеты в «Стандарт» нельзя вернуть или обменять» with 4 rows; Figma has «в вагонах типа «Стандарт»» and 3 rows. Impl follows SPEC.
3. **Note in Loading / No-seats**: SPEC says note is «Стандарт only» and does not say whether it hides in these states; Figma hides it (bug 6).
4. **Mid-booking changes**: SPEC does not define what happens when the car or scenario changes during booking (bug 4); in prod only Debug can do it.
5. **Selection on car switch**: SPEC does not say whether it resets (impl resets, bug 17).
6. **«Выбрать другой вагон»** in Люкс or a sold-out car: SPEC says «in the prototype it switches to Люкс», which is a no-op for Люкс (bug 10).
7. **«Free» count while loading**: shown as the real value (46 из 52); SPEC only defines «0 из 52» for no-seats.
8. **Tap-to-stop-fling**: SPEC says «pointerup without more than ~8 px movement», which a fling-stop tap satisfies (bug 1). The rule needs a scroll-recency clause.
9. **Debug «mirrors the query params»**: it mirrors on load only; the URL is not updated when the panel changes.
10. **Booking after success**: SPEC does not say whether the screen stays interactive (bug 9).

---

# Round 2 (after the developer's fixes)

Same URL, dev server unchanged. Chromium (393, 375, 360 px; CDP touch) and WebKit (393, 360 px; tap only, no CDP). Console errors and warnings: none in any run. Scripts: `t20.mjs <width> <engine>` (exploratory pass), `t21`–`t25` (focused re-checks), plus the round-1 scripts re-run unchanged. Screenshots: `shots/r2/`.

## 1. Round-1 bugs re-checked

| # | Round-1 bug | Status | Evidence |
|---|-------------|--------|----------|
| 1 | Tap that stops a fling toggles the seat | **Fixed** | `t18c.mjs`: momentum at tap 5/5, selection changed 0/5. `t20` flick+tap on standard, vip, vipcoupe at 393/375/360: 0/5 toggled each. A tap 100 ms or more after the last scroll event still selects; one at 40 ms is ignored (by design, 120 ms window). |
| 2 | Keyboard focus hides seats under the footer | **Fixed** | `t11b.mjs`: forward Tab over 70 stops, no seat above y 776 or below the legend; only «Назад» is reported. |
| 3 | 360 px: «мест свободно» clipped, caption wraps | **Fixed** for the clipping (`t9.mjs`: no overflow at 320/360/375/430). The caption now wraps by design on narrow phones; the side effect is R2-1 below. |
| 4 | Booking not cancelled on car/scenario change | **Fixed** | `t8.mjs` A/B: no snackbar, no state change after the timer. `t24.mjs` with a stubbed bridge: 0 `cta` messages after switching car mid-booking. |
| 5 | Skeleton columns overlap | **Fixed** | `t7.mjs`: blocks at x 92.5, 140.5, 212.5, 260.5 (40 wide, 8 gap inside each pair), symmetric inside the 240 px card. `shots/r2/side-standard-loading.png` matches Figma. |
| 6 | Note shown in Loading / No-seats | **Fixed** | `t17r2.mjs`: note is null, scheme starts at y 211 in both. |
| 7 | Rapid car switching cuts the skeleton short | **Fixed** | `t8.mjs` C: skeleton visible until about 620 ms after the last tap (earlier 250 ms). Standard to Lux to VIP to Coupe to Standard within 400 ms ends on Standard with 52 seats, no skeleton left, selection empty. |
| 8 | Note tap ignored during sheet exit | **Fixed** | `t5c.mjs`: re-open works at 0, 150, 300, 450, 600, 900 ms. |
| 9 | Seats/button unlock right after success | **Fixed** (per decision) | `t20` 4/4b/4c: after success seats stay locked, a seat tap unlocks (selection `[5,6,8]`); «Продолжить» only re-sends checkout (cta 1 then 2, no spinner, no new booking); double-tap Continue sends 1 cta. |
| 10 | «Выбрать другой вагон» leads to the same car | **Fixed** | `t8.mjs` D: noseats+Lux goes to VIP (12 из 48), noseats+Standard goes to Люкс. |
| 11 | Identical snackbars pile up | **Mostly fixed**, see R2-3 | `t19.mjs`: 4 failed bookings leave 2 nodes (1 exiting); `t20` 9b: 6 fails leave 2 nodes. Messages are replaced. |
| 12 | `ms=1500` selects no radio | **Fixed** | Debug now shows «1,5 с» checked. |
| 13 | Sheet copy/rhythm differs from Figma | **Unchanged** (SPEC-driven, Polish) | `shots/r2/sheet.png`. |
| 14 | «Занято» number contrast | **Unchanged** (token-driven, Polish) | |
| 15 | Seat state announced twice | **Fixed** | Label is «Место 5, 150 сом» (free) or «Место 9, занято»; `aria-pressed` carries the selection. |
| 16 | «выберите другое» when sold out | **Fixed** | `t8.mjs` E: «Купе 4 уже купили — свободных купе больше нет». |
| 17 | Silent selection reset on car change | **Unchanged** (Polish, decision pending) | |
| 18 | No seat hover state | **Fixed** | Desktop hover colour changes from rgb(232,232,237) to about rgb(222,222,227). |
| 19 | Debug outside tap selects the seat | **Fixed** | `t13.mjs`: the panel closes, selection stays empty. |

No regressions found in the round-1 areas: totals, captions, limit, taken/fail/success outcomes, sheet (open, Понятно, backdrop, swipe, Esc, focus trap, focus returns to the note), scroll hairline, hint, footer clearance.

## 2. New findings

| # | Sev | Title | Repro | Expected | Actual | Screenshot |
|---|-----|-------|-------|----------|--------|------------|
| R2-1 | Minor | Footer height flips 89 to 76 px on the first selection at 375/360 px, so the page jumps and the next tap is lost | Width 375 or 360: `?mode=seats&car=standard`, scroll to the very end, tap seat 44 (`t22b.mjs`). Then tap 5 seats 60 ms apart at the end of scroll (`t22.mjs`) | SPEC «Scroll»: no jump when the footer content changes; Figma has one-line caption | The empty caption «Выберите места на схеме» (also «Купе 4 и 5 · до 12 человек» at 375/360) wraps, so the footer is 89 px, and drops to 76 px with one selected. At the end of scroll the scrollTop falls 415.5 to 402.5 and the whole scheme moves 13 px down under the finger (seat 44 from y 151.9 to 164.9). That scroll event then falls into the 120 ms fling guard, so a second tap within about 60 ms is dropped (`t22.mjs`: 4 of 5 selected at 375 and 360, 5 of 5 at 393). Humans rarely tap 60 ms apart, so the lost tap is a side effect; the 13 px jump is the real defect. Fix: reserve the two-line height (`min-height` on the caption) at narrow widths, shorten the empty caption to «Выберите места», or do not let a layout-driven scroll set `lastScroll` (compare `scrollTop` against the last value the user caused) | `shots/r2/360-lux-end-5.png`, `shots/r2/360-vipcoupe.png` |
| R2-2 | Minor | A snackbar about the previous car survives a car change | `?mode=seats&car=lux&booking=taken&ms=300`: select 5, «Продолжить», then Debug → VIP within 3 s (`t20` 7b, all widths, both engines). Real path: last free seat taken, then «Выбрать другой вагон» | Toast cleared or replaced on car change | «Место 5 уже купили — выберите другое» stays on top of the new car (VIP), where seat 5 is occupied for unrelated reasons | n/a (text in `t20` output) |
| R2-3 | Polish | Refused-seat spam makes the snackbar flicker | Select 5 seats, then tap a 6th about every 60 ms for 1.5 s (`t20` 9, `shots/r2-393-chromium-snack-spam.png`) | One steady snackbar | Each refused tap replaces the toast and replays its enter animation; the DOM holds up to 6 toasts mid-transition at once (opacity 1, top 28–34 px), shown half-transparent and overlapping the wagon title. It settles about 2.6 s after the last tap. Fix: keep the visible toast and only restart its timer | `shots/r2-393-chromium-snack-spam.png` |
| R2-4 | Polish (SPEC ambiguity) | Figma booking and taken renders have no note, the implementation keeps it | `?mode=seats&car=standard`, select 5 and 6, «Продолжить» (booking) or `booking=taken` | `figma/standard-booking.png` and `standard-taken.png`: scheme starts at the no-note position | Note is shown in both (`shots/r2/side-standard-booking.png`). Only `standard-2-seats.png` has a note. Probably the Figma frames were built without it | `shots/r2/side-standard-booking.png` |

## 3. Exploratory pass: micro-interactions and timing (all passed unless listed above)

Run at 393, 375 and 360 px in Chromium; 393 and 360 in WebKit (no CDP, so no holds or flicks there).

- **Rapid taps on one seat** (back-to-back, 0 to 40 ms gaps; 2, 3, 4, 5, 8, 9, 10 taps): state follows tap parity every time, transforms and animations back to none, no stuck scale. Six distinct seats tapped with no gap: first five selected, sixth refused, no duplicates in the selection.
- **Tap and hold** (300, 900, 2000 ms; touch): pressed look and scale 0.92 shown during the hold, toggles on release (like iOS), no contextmenu, no selectstart, no text selection. Occupied seats never show a pressed look. Press then slide 40 px off the seat and release: no change.
- **Tap during the pop (70 ms after selecting)**: deselects cleanly, no transform left. **Four taps during an occupied-seat shake**: shake restarts from the current position, no snap, nothing left running.
- **Tap during booking**: seat taps and a second «Продолжить» are ignored, no pressed look on seats, one success snackbar, one cta message.
- **Scroll starting on a seat**: fast flick shows no pressed flash and no selection; a slow 40 px drag shows press then release (2 mutations) and no selection.
- **Flick then tap**: 0 toggles over 15 trials per width (see Fixed #1). A tap at 100, 140, 200 and 400 ms after a programmatic scroll toggles; at 40 ms it is ignored.
- **Car switching mid-animation** and **during the pop**: see Fixed #7; plus R2-2.
- **Sheet open/close spam** (12 cycles of note tap and «Понятно», then 5 backdrop taps plus Esc): sheet ends closed, scroll not locked (`overflow` back to normal), no leftover `aria-hidden`/`inert`, seat tap and scroll work after it, focus returns to the note after «Понятно» or a backdrop tap. In one WebKit run the sheet was left open because my scripted «Понятно» tap hit the sheet while it was still animating in; the state was consistent (scroll locked, dialog present) and closes normally, so I treat it as a test artefact.
- **Snackbar spam**: see R2-3 and Fixed #11. Fail spam (6 bookings) stays at 1 visible toast. Auto-dismiss about 6 s.
- **Width 360/375**: header row no longer clips; footer caption wraps (see R2-1); scheme and hint stay inside the screen at 320 px too.
- **WebKit vs Chromium**: no behavioural differences in anything runnable with taps only.

## 4. Figma comparison (round 2)

Side-by-sides in `shots/r2/side-*.png` (left Figma, right implementation at 393 px). Matches within 1 to 3 px: appbar, wagon row, legend, scheme geometry, seats, tables, WC, hint, footer, booking spinner (spinner centred, caption «5 мест» kept, matches `standard-booking.png`), loading skeleton (now two symmetric pairs, no note), no-seats footer. Remaining visible differences: the wagon price shows «150 ⃀» where Figma shows «150» (SPEC conflict, Ambiguity 1 above); sheet text and row spacing (SPEC-driven); note present in booking and taken frames (R2-4); the footer is 76 px without the home-indicator mock (Figma's 110 px includes it).
