# Seat screen: mobile re-review (300 px scheme, 44 px seats)

Real WebKit (playwright webkit-2104, touch, DPR 3) at 320/360/375/393/430 wide, plus iOS Simulator (iPhone 17 Pro, iOS 26 Mobile Safari) screenshot `shots/r3-sim-vipcoupe.png`. Source not edited. Scripts: `mobile-r3.cjs`, `mobile-r3b.cjs`, `mobile-r3c.cjs`, `r3-footer*.cjs`, `shot-r3.cjs`. Frame numbers are software-rendered WebKit on a Mac: compare variants with each other, not with a phone. A native-scroll `pointercancel`, the long-press callout and iOS 17.x WebKit could not be run here.

## Ranked findings

### Major

**M1. The «Продолжить» button loses its right padding at 375 and below, and is cut off at 320 (empty selection, Standard).**
- Evidence (button right edge, empty state, `car=standard`): 320 wide: 360.2 (40 px outside the screen), 360 wide: 360.6 (flush with the edge, 0.6 px outside), 375 wide: 360.8 (should be 359), 393: 377 (correct). With seats selected (`2 места`) the button is correct (344 at 360, 359 at 375). `shots/r3-360-standard.png` shows the rounded corner clipped at the right edge.
- Why: the caption «Выберите места на схеме» is about 185 px on one line. DS `FloatingContainer.module.css:78` gives it `flex: 0 0.01 auto; min-width: min-content`, so it does not shrink, and `:57` puts a 32 px gap before the button. 16 + 180 + 32 + button squeezed to its text (132) = 360, so the right padding is gone and the button overflows below 360. The page itself does not scroll sideways (`scrollWidth` = viewport) because the scroller clips it, so nothing shows the problem except the cut-off CTA.
- Fix, verified by injecting it (button right = viewport − 16 at 320/360/375, footer height unchanged at 89 px, caption wraps to two lines):
  DS change in `/Users/izabirov/Documents/MTravel/mtravel-ui/src/components/FloatingContainer/FloatingContainer.module.css:78`: `flex: 0 1 auto;` (keep `min-width: min-content`, so the caption still never goes below its longest word). Then the usual DS flow (typecheck, shoot, consumers' checks, publish).
  Project-only alternative if the DS must stay as is, in `TrainSeatsScreen.module.css`: `@media (max-width: 392px) { .footer.footer.footer[data-layout='row'] [data-floating-price][data-caption] { flex: 0 1 auto; } }` (specificity 6 beats the DS rule's 5).

### Minor

**M2. Pop + SwapNumber count + colour transitions together give 150–250 ms frames in some runs (software WebKit).**
- Evidence, 5 taps on free seats of Люкс (+500 each), every tap 60 ms apart, DPR 3:

| run set | max frame | frames over 30 ms |
| --- | --- | --- |
| all motion on (4 runs) | 255, 156, 31, 38 ms | 17, 7, 1, 1 |
| pop disabled (4 runs) | 43, 37, 21, 25 | 1, 1, 0, 0 |
| SwapNumber count off (4 runs) | 32, 36, 28, 35 | 1, 1, 0, 1 |
| seat colour transitions off (4 runs) | 35, 37, 22, 29 | 1, 1, 0, 0 |
| reduced motion (lux and VIP, 3 runs each) | max 21 to 45 | 0 to 1 |
| motion on, lux / VIP (3 runs each) | max 47, 80, 49 / 152, 31, 26 | up to 7 |

  Removing any one of the three removes the long frames in 12 of 12 runs, so the cost is the sum, not a single component. 0 long tasks (>50 ms) were reported by `PerformanceObserver` in any run; the spikes are rendering, not script.
- SwapNumber on its own: one `textContent` write per frame; a forced layout after it costs p50 1 ms, max 2 to 7 ms (Standard 78 samples, Lux 67, VIP-купе 36). Scrolling the 52-seat scheme: p50 16 to 17 ms, p95 19 to 21 ms, max 21 to 40 ms. Fine here; on a 4x slower CPU the per-frame layout alone would be 4 to 28 ms.
- Fix (cheap, no visual change): isolate the changing text so its layout cannot touch the footer or the scheme. In `/Users/izabirov/Documents/MTravel/mtravel-ui/src/components/SwapNumber/SwapNumber.module.css`, `.root { display: inline-block; contain: layout paint; }` (width still follows the digits). On the seats in `Scheme.module.css`, `.seat, .coupe { contain: layout paint; }` and `.schemeWrap`/`.scheme` `contain: layout style`. Re-measure on a real device before shipping; if long frames remain, skip the colour transition while a pop is running (`.seat[data-state]` transition only on `.chair`/`.num` colour, already so) or shorten the count to 200 ms for sums over 1 000.

**M3. `MOMENTUM_MS = 3000` treats any scroll within 3 s of a scrolling touch as user scroll (`tap.ts`, `trackUserScroll`).**
- Evidence: a programmatic scroll 700 ms after a user flick (for example a layout clamp) and a tap 39 ms later: tap ignored. A programmatic scroll with no preceding touch: tap accepted at 46 ms.
- Phone effect: after a scroll, a layout-driven scroll (footer height change, scheme replaced) can swallow one tap that comes within 120 ms of it. Rare; the tap simply has to be repeated.
- Fix: end the momentum window when scrolling stops: in `onScroll` keep `momentumUntil = Math.min(momentumUntil, now + 250)` each time a user-scroll event is seen, so a quiet period of 250 ms closes the window.

### Polish

**P1. The hint rail is tight next to the scheme at 360.** Hint text left edge is 3.5 px from the scheme edge at 360 (7.3 at 375, 11.8 at 393, 21 at 430). The text column (13 px wide) never touches a seat (27.5 px from the last seat edge at 360) and has `pointer-events: none`. No change needed; at 320 it would collide, but 320 is outside the supported sizes.

**P2. A tap in the 12 px gap between two seats does nothing and gives no feedback.** Measured: tap at the gap centre (6 px from each seat): neither seat toggles; 1 px inside either seat toggles that seat only. The 44 px targets and 12 px (8 px vertical) gaps are correct at all widths (seat 44 x 44, gaps 12 and 8, pair gap 52). Whether iOS Safari retargets the `click` to the nearest seat could not be tested (taps cannot be sent in the Simulator from the shell). If it does, the `click` has no preceding `pointerup` on that seat, so `useTap` takes it as a keyboard click and skips the fling guard. Low impact.

**P3. At 360 and 375 «мест свободно» wraps to two lines in the wagon row** (`wagon` row height 87 px at 360). Intentional per the CSS comment (`min-width: 393px` nowrap); the row grows by one line, no overflow.

## Verified OK

- **44 px seats, 12 px gaps:** no overlap, no horizontal overflow at 360/375/393/430 (scroller `scrollWidth` = viewport).
- **Safe areas** (injected `--safe-bottom: 34px`, `--appbar-safe-top: 59px`): Appbar 123 px, legend sticks at 123 with the hairline, footer 110 px (76 + 34), button 48 px, last seat row 24 px above the footer at scroll end (scheme bottom 718, footer top 742).
- **Tap during momentum** (touch events faked on the scroller, fresh 3.3 s window per row): after a flick the tap is ignored at 12, 56 and 105 ms after the last scroll event and accepted at 157 ms; a tap 46 ms after a non-user (programmatic) scroll is accepted.
- **Selection and callout:** `user-select: none` on the wagon title, prices, legend, hint, footer price, note and scheme; seats `touch-action: manipulation`. `-webkit-touch-callout` reads `null` in desktop WebKit, so the long-press callout still needs one check on a device.
- **`@starting-style`** is in the stylesheet and works in this WebKit: the new scheme goes 0, 0.52, 0.64, 0.80, 0.91, 0.96, 0.99 in about 110 ms. Safari 17.5+ has it; iOS 17.0 to 17.4 skips the fade (scheme appears at once), which is the accepted fallback.
- **Reduced motion:** the scheme still fades (opacity only, 0 to 0.99 in about 90 ms); no pop or shake animations start; SwapNumber writes the final value at once (reduced runs: max frame 21 to 45 ms).
- **Loading, then scheme:** no layout shift. Page height 1309 in both, scheme top 269, skeleton 300 x 940 equal to the scheme, note slot 42 px reserved while loading.
- **`inert` on the hidden note while loading:** attribute present (`inert=""`), the button inside cannot be focused, a hit-test at its position goes through to the page. `inert` is Safari 15.5+.
- **Press feedback and haptics unchanged** from round 2 (press at +30 ms, haptic on `pointerup`).
- **Console and page errors:** 0 in every run.
