# Seat screen: mobile / WebKit QA

Scope: `?mode=seats`, code review plus a real WebKit run. Nothing in `src/` was edited.

Method:
- iOS Simulator (iPhone 17 Pro, Mobile Safari): the page loads and renders correctly. Screenshot: `qa/shots/sim-seats.png`. Taps cannot be driven from the shell there.
- playwright-core WebKit (webkit-2104) at 393x852, DPR 3, `isMobile`, `hasTouch`, real `touchscreen.tap`. Scripts: `qa/mobile-webkit.cjs`, `qa/mobile-webkit2.cjs`, `qa/mobile-webkit3.cjs`.
- Limits: desktop WebKit has no `Touch` constructor, so a native-scroll `pointercancel` could not be reproduced. Pans were simulated with pointer events. Frame numbers come from software rendering on a Mac, not an iPhone. Treat them as relative only.

## Measured

| Check | Result |
| --- | --- |
| Press feedback start | `pointerdown` at t, `data-pressed` set at t+6 ms, before `touchstart` handlers settle and 44 ms before `click`. Feedback is on pointer-down, not on click. |
| Tap latency | `pointerup` to `click` = 35 ms (no 300 ms delay). Haptic message posted 1 ms after `pointerup`. |
| Mutations per seat tap (whole scroller) | 5 DOM mutations. Only the tapped seat, the footer and the legend change. Memoisation works. |
| Pan over seats (pointerdown, 12 moves of 10 px, pointerup) | seat did not toggle. |
| Rapid taps (6 taps on one seat, 40 ms apart) | even count leaves the state `free`. No stuck press. |
| Long tasks during all runs | 0 |
| Console / page errors | 0 |
| Frames, programmatic scroll 90 frames | p50 16 ms, p95 22 ms, max 54 ms (software WebKit; noise) |
| Footer height | 76 px in Standard with 0 seats, 5 seats and VIP-купе with 2 купе (one-line caption in all). No jump. |
| Last seat bottom at scroll end | 655 px, footer top 776 px (121 px clearance) |
| Seat gaps | 12 px horizontal, 8 px vertical. Hit test: only the seat's own 40x40 box catches the tap; 4 px outside hits nothing. |
| Reduced motion (`reducedMotion: reduce`) | `--motion-reduce` = 1, no WAAPI animations started on tap. OK. |
| Sticky legend | at scrollTop 200 legend top = 64 = appbar bottom, hairline opacity 1. Hint opacity 0 after scroll. OK. |
| Bridge | `haptic` light / soft / error and `cta checkout` are posted as the host expects. |

## Blocker

None found.

## Major

### M1. The status bar is never switched to dark content inside the app
- `src/lib/native.ts:5-9` has no `statusBar` message, and nothing in `TrainSeats/` or `App.tsx` posts one.
- Host: `ExcursionViewController.swift:23` starts with `statusBarStyle = .lightContent`. It only changes on a `{type:'statusBar', style}` message (`:143-144`) or the legacy `statusBar` handler (`:127`).
- On a phone: the Appbar is white, so the clock, battery and signal are white on white. The top of the screen looks empty. Safari does not show this because it draws its own bar.
- Fix, in `src/lib/native.ts`:
  ```ts
  type Msg = ... | { type: 'statusBar'; style: 'light' | 'dark' };
  export const nativeStatusBar = (style: 'light' | 'dark') => post({ type: 'statusBar', style });
  ```
  In `TrainSeatsScreen.tsx` add `useEffect(() => { nativeStatusBar('dark'); return () => { nativeStatusBar('light'); }; }, []);`. The cleanup matters because the host reuses one controller style for the next screen. The host handler needs no change.

### M2. Double-tap zoom and text selection / callout outside the seats
- `index.html:5` has `width=device-width, initial-scale=1.0, viewport-fit=cover`, with no `maximum-scale`.
- `touch-action: manipulation` is set only on `button` (`styles/base.css`) and on `.seat` / `.coupe` (`Scheme.module.css:123`). Measured on `body`: `touch-action: auto`, `-webkit-user-select: text`.
- On a phone: a double-tap on the wagon row, legend or appbar title zooms the page inside the WKWebView, and the fixed footer and sticky bars come loose from the layout. A long press on «Вагон 3», the price or the caption selects text and shows the iOS callout and magnifier. A fast second tap on the legend or the scheme body (not on a seat) can also zoom.
- Fix, in `TrainSeatsScreen.module.css` `.screen`:
  ```css
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  ```
  If the whole app should behave this way, put it on `html` in `base.css`. Do not add `user-scalable=no` as the only fix: WKWebView honours it but it removes accessibility zoom.

## Minor

### m1. A selection cue is replayed when a seat remounts
- `TrainSeatsScreen.tsx:85, 128`: `cue` is never cleared. `Scheme.tsx:36` unmounts all seats while `loading` is true, and `Seat.tsx:55` runs `playCue` in a mount effect.
- Reproduced: select seat 5, switch the car (or the scenario to loading and back), return to Standard. Seat 5 is `free`, yet a 3-keyframe scale pop plays on it (`mobile-webkit3.cjs`: `[...,"5",3]` after both switches). The same happens with a stale `nope` shake.
- On a phone: after the 600 ms skeleton, one seat visibly pops for no reason.
- Fix: skip the mount run, or clear the cue after it plays.
  ```ts
  // TrainSeatsScreen.tsx
  const fire = (kind, n) => setCue({ kind, n, id: ++cueSeq.current });
  // in changeCar and in onScenario: setCue(null);
  ```
  Also in `Seat.tsx:55` / `Compartment.tsx:31` guard with a ref of the last played id: `const played = useRef<number>(cue?.id ?? 0); useEffect(() => { if (cue && cue.id !== played.current) { played.current = cue.id; playCue(...); } }, [cue]);`.

### m2. `swallowClick` stays true after a pan or a cancelled tap
- `tap.ts:80`: `swallowClick.current = true` is set on every `pointerup`, including after the finger moved (`start` null) when no `click` follows. It resets only on the next `pointerdown`.
- On a phone: after a scroll that ended on a seat, the next keyboard or VoiceOver / Switch Control `click` on a seat is swallowed once. The user activates and nothing happens.
- Fix: set it only when a tap fired.
  ```ts
  onPointerUp(e) {
    const s = start.current; start.current = null; setPressed(false);
    if (s && s.id === e.pointerId) { swallowClick.current = true; tap.current(); }
  }
  ```
  Also clear it in `onPointerCancel` and after about 400 ms with a timer or by comparing `e.timeStamp`.

### m3. Press flashes on every scroll that starts on a seat
- `tap.ts:62-67`: `setPressed(true)` on every touch `pointerdown`. Seats cover almost all of the scheme, so every scroll start over a seat scales it to 0.92 for the 8 px slop distance (and until iOS sends `pointercancel`, usually 1 to 3 frames).
- On a phone: the seats under the finger twitch while the user scrolls the scheme.
- Fix (keeps feedback on pointer-down for a stationary finger, hides it during a pan): for `pointerType === 'touch'` set pressed after 40 ms (`const t = setTimeout(() => setPressed(true), 40)`; cancel it in move, up and cancel). Or accept it, since it is the cost of the spec rule «feedback on pointer-down». Apple's own list cells delay highlight by about 100 ms.

### m4. Occupied seats, and every seat during booking or loading, still press down
- `Seat.tsx:63` and `Scheme.module.css:131`: `data-pressed` scales every seat, including `data-state='occupied'`, and also while `booking` or `loading` make `onTap` return (`TrainSeatsScreen.tsx:132`).
- On a phone: an occupied seat dips, then shakes. A seat tapped during the 1.2 s booking dips and nothing else happens (no feedback at all).
- Fix: `.seat[data-state='occupied'][data-pressed] { transform: none; }` and pass `locked={booking}` to `Scheme` so seats get `aria-disabled` and no pressed styling; or play the nope shake while booking.

### m5. Booking timers are not tied to the car or to a new booking
- `TrainSeatsScreen.tsx:166, 175-194`: `later()` pushes timers that are never removed from `timers.current`, and `book()`'s callback closes over `car`, `picked` and `outcome` at the time of the tap. `changeCar` (`:159-168`) sets `booking=false`, but the pending callback still fires.
- Reproduced by reading, reachable from the debug panel only: switching the car during booking later shows «Места забронированы» and posts `cta checkout` for a car the user left, or marks a seat taken in the old car. Also after success the button is enabled again, so a second «Продолжить» books the same seats twice (the host only toasts, a real checkout would be opened twice).
- Fix: keep the booking timer id in a ref, `clearTimeout` it in `changeCar`, and after success keep `booking` true (or navigate) until the host takes over.

### m6. `--footer-h` lags one frame behind the footer
- `TrainSeatsScreen.tsx:222-231`: `ResizeObserver` then `setFooterH` then padding changes on the next commit. All tested captions are one line (76 px), so no jump was seen. The no-seats bar is taller (column layout, `topText`).
- On a phone: switching to «Нет мест» at the end of the scroll extends the page one frame after the footer grows, and switching back at the end clamps `scrollTop`, so the last row shifts by the height delta once.
- Fix: write the variable directly, with no React state: `el.parentElement!.style.setProperty('--footer-h', el.offsetHeight + 'px')` inside the `ResizeObserver` callback (and once in the layout effect). This also removes a whole-screen re-render per footer resize.

### m7. `measure()` runs `getBoundingClientRect` twice per scroll frame and sets three states
- `TrainSeatsScreen.tsx:199-207`. Cheap today (no long tasks, no dirty layout during scroll), but it is a layout read in a scroll path on a 120 Hz ProMotion screen.
- Fix: replace the stuck check with an `IntersectionObserver` on a 1 px sentinel placed just above the legend (`rootMargin: -${barH}px 0 0 0`), and the hint with a one-shot `{ once: true }` threshold. `atEnd` stays as is (reads of `scrollTop` / `scrollHeight` do not force layout when clean).

## Polish

- P1. `tap.ts:11, 15`: `getComputedStyle(document.documentElement)` twice per cue, which forces a style recalc inside the tap. Cache once and refresh on `matchMedia('(prefers-reduced-motion)')` change, or read `--motion-scale` when the effect first runs.
- P2. `tap.ts:20`: `getAnimations().forEach(cancel)` restarts a half-played pop or shake from rest, so a rapid second tap snaps the seat by up to 3 px (shake) or 6 percent (pop). Rapid taps on one seat were stable in the test, so this is cosmetic. Fix: `a.commitStyles()`-free approach, start the new animation from the current offset (`composite: 'replace'` with an `iterationStart`), or finish the old one (`a.finish()`) when the new cue is the same kind.
- P3. iOS host `haptic()` (`ExcursionViewController.swift:165-171`) creates a new feedback generator for every message and never calls `prepare()`. The first haptic after idle can lag 30 to 60 ms behind the tap. Keep `UIImpactFeedbackGenerator` instances as properties and call `prepare()` after each use. No page change needed.
- P4. Rubber-band: `.scroller` (`TrainSeatsScreen.module.css:28-36`) bounces on iOS and `overscroll-behavior: contain` does not stop the bounce. The gray `.screen` background shows above the sticky Appbar while pulled down at the top, and the host shell colour (`coverColor`, `ExcursionViewController.swift:34`) shows if the outer WKWebView scroll view bounces too (`bounces` is not disabled in the host; verify on a device). Fix: `webView.scrollView.bounces = false` in the host, and `.screen { background: var(--color-bg-surface) }` behind the Appbar region if the inner bounce is kept.
- P5. `.scroller` has `-webkit-overflow-scrolling: touch` (`:34`), which is a no-op since iOS 13. Harmless.
- P6. Safari (not the app): in the Simulator screenshot the 100% height chain (`html, body, #root` in `base.css`, `.screen` at 100%) leaves the footer above the floating Safari toolbar with a visible empty strip. In the WKWebView host the view is full height, so this is only a browser-preview issue. Use `height: 100dvh` on `#root` if the screen is ever opened in a browser.

## Reviewed, no issue

- `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent` (also set on `body` in `base.css`), `-webkit-touch-callout: none` and `user-select: none` on seats and купе: all measured on the seat. No tap highlight, no callout on seats.
- Tap vs pan: pointer events with an 8 px slop; native-scroll `pointercancel` clears `start` and `pressed` (`tap.ts:83-86`). `pointerleave` on touch is harmless (implicit capture).
- Ghost click: `pointerup` taps and the following `click` are swallowed once; no double toggle was seen (state after 1 tap = selected, after 6 taps = free).
- Re-renders: `Seat` and `Compartment` are `memo`, `onTap` is stable via `live` ref, the `Scheme` render only touches changed seats. 5 DOM mutations per tap.
- Animations: press = `transform` transition on the button, pop and shake = WAAPI `transform` on the inner `.art`, so they do not fight each other. Colour transitions are paint-only, on the one seat that changed. No `will-change` anywhere.
- Reduced motion: both `prefers-reduced-motion` and `data-motion='reduce'` are handled in CSS (opacity 0.85 on press) and `playCue` returns early. Confirmed with `reducedMotion: 'reduce'`.
- Timers and observers: unmount cleans `timers`, the `ResizeObserver`, the rAF and the resize listener. `CrossFade` cancels its WAAPI ghost on unmount. (Only the unbounded growth of `timers.current` in m5.)
- Sticky legend and Appbar inside the absolute scroller: legend top equals the Appbar bottom (64 px at safe-top 0, `--bar-h` adds the safe inset in the app).
- Footer: `FloatingContainer` is `position: absolute` in a `height: 100%` shell, not `fixed`, so it does not jump with the Safari toolbar. Bottom padding clears it with 121 px spare.
- Safe area: top uses `--appbar-safe-top` or `env(safe-area-inset-top)`; bottom uses `--floating-container-safe-bottom` falling back to `env(safe-area-inset-bottom)`. `viewport-fit=cover` is present.

## Native bridge contract (`src/lib/native.ts` vs `ExcursionViewController.swift:126-146`)

| Page message | Host | Verdict |
| --- | --- | --- |
| `haptic` light | `default` branch, `.light` impact | OK |
| `haptic` soft | `.soft` impact | OK |
| `haptic` success | `UINotificationFeedbackGenerator .success` | OK |
| `haptic` error | `.error` | OK |
| `back` | `popViewController(animated:)` | OK |
| `cta` `checkout` | `Toast` «Нативный экран: оформление». Nothing else happens, so the page stays on screen with enabled seats. | OK for the prototype (see m5) |
| `torch` | handled, unused by this screen | OK |
| `statusBar` | handled, but the page never sends it | See M1 |

No page message is ignored by the host and no style is unhandled. Unknown haptic styles fall back to `.light`. The host messages `share` is not used by this screen.

---

# Round 2

Re-run on WebKit (playwright webkit-2104, 393x852, DPR 3, touch) after the developer's changes. Scripts: `mobile-round2.cjs`, `mobile-round2b.cjs`, `mobile-round2c.cjs`, `mobile-round2d.cjs`. Frame numbers are from software rendering on a Mac, so only compare them with round 1. A native-scroll `pointercancel` is still not reproducible there.

## Status of round 1 findings

| # | Verdict | Evidence |
| --- | --- | --- |
| M1 status bar | Fixed | Bridge receives `{"type":"statusBar","style":"dark"}` on mount, `light` on unmount (dark, light, dark on load = StrictMode double mount in dev only). Host already handles it (`ExcursionViewController.swift:143`). `html` background is `rgb(255,255,255)`. |
| M2 zoom / selection | Fixed on the screen | `.screen`: `touch-action: manipulation`, `user-select: none`. A child (wagon row) reports `touch-action: auto` and `user-select: none`, but `manipulation` is inherited in effect because it applies to the ancestor chain, so double-tap zoom is off. `-webkit-touch-callout` reads `null` in desktop WebKit (property not exposed there); verify the long-press callout on a device once. |
| m1 stale cue | Fixed | Select 5, Debug Люкс then Стандарт: 0 animations on any seat after remount (7 animations total, all footer/ghost). `useCue` plays once per id. |
| m2 swallowClick | Fixed (see N2) | Pan ending on a seat then click at 100 ms is swallowed, at 700 ms it toggles. The flag no longer outlives 500 ms. |
| m3 press flash during scroll | Fixed | Touch press shows after 53 ms; a pan cancels the timer. |
| m4 occupied / booking dip | Fixed | Mouse hold 200 ms on occupied seat 9: `data-pressed` stays absent. `locked` removes pressed state during booking. |
| m5 booking vs car | Fixed | Booking started, car switched at 500 ms, waited 3.6 s: no `cta`, no snackbar, no spinner. After success the button posts `cta` again only (no second booking, 1 then 2 `cta`, 1 snackbar). |
| m6 `--footer-h` | Fixed | `--footer-h` = `76px` = footer `offsetHeight`, written from the observer without React state. |
| m7 measure() layout reads | Fixed | Legend hairline opacity 1 when stuck via `IntersectionObserver`, hint 0 after scroll. No `getBoundingClientRect` in the scroll path. |
| P1 / P2 | Fixed | One style read per cue; interrupted pop/shake start from the current computed transform (`tap.ts:37-40`). |
| P3 host haptics | Fixed | `lightImpact`, `softImpact`, `notification` are properties with `prepare()` (`ExcursionViewController.swift:112-113, 167-177`). |
| P4 top rubber-band | Fixed for the top; unverified on device | `html` white so the pull above the Appbar is white. Host `bounces` not checked on a device. |

## Measurements (WebKit, touch)

- Press feedback: real tap `pointerdown` t, `pointerup` t+2 ms, `click` t+14 ms. Haptic posted at `pointerup`.
- Press visible after a hold (touch): 30 ms none, 60 ms shown at +55 ms but only scale 0.983 at release, 100 ms scale 0.924 at release, 150 ms full 0.92. Mouse: shown at +3 ms.
- DOM mutations per seat tap: 2 on the seat itself (`data-state`, `aria-pressed`); 14 in the whole `#root` including the footer price swap and caption cross-fade.
- Long tasks: 0 over all runs. Console and page errors: 0.
- Frames, 90-frame scroll: p50 17, p95 18, max 19 ms, 0 over 20 ms. 6 rapid taps with pop and footer swap: p50 17, p95 18, max 19, 0 over 20 (round 1: max 54 and 97).
- Fling guard: tap 5 ms and 58 ms after the last scroll event is ignored, 135 ms and 265 ms after is accepted (seat toggled). A scroll event during the touch (+1 px at 30 ms) cancels that tap, as designed.

## Keyboard / VoiceOver

- Focused seat 14, Enter: `free -> selected`; Space: `selected -> free`. Works, once per press.
- Synthetic `el.click()` with no pointer events: toggles (`free -> selected`).
- Pointer sequence `pointerdown, pointerup, click` (what VoiceOver or a tap dispatches), twice 250 ms apart: toggles exactly once per activation (`free, selected, free`), no double fire.
- Pan ending on a seat, then a click-only activation at 100 ms: swallowed; at 700 ms: works.
- The developer's reason for the window is valid: a desktop mouse drag that starts and ends on the same seat fires `click` on that seat even though the tap was rejected for movement. The window (500 ms) is the right fix for it. A click-only activation after a real tap is not affected because the tap's own click consumes the flag.

## New issues

### N1. Polish: the 50 ms touch press delay makes quick taps show no press
- `tap.ts:11, 111`. A finger tap shorter than about 50 ms (a flick tap) never shows the press at all; one of 60 ms shows 0.983, so it reads as a flicker rather than a press. Deliberate taps (80 to 120 ms) look fine. The select pop and the haptic still answer, so it does not feel dead.
- Fix, if you want the press more present: `const TOUCH_PRESS_DELAY = 30;` and shorten the press-in for touch: in `Scheme.module.css` set `--_press-in` to `calc(var(--motion-duration-instant) * var(--motion-scale) * 0.7)`. Leave as is if the pop is judged enough.

### N2. Polish: the 500 ms window also swallows a click-only activation after a pan
- `tap.ts:126`. `swallowUntil` is set on every `pointerup`, including pans and rejected flings. A VoiceOver user cannot hit this (VO sends the pointer sequence together with the click), and a keyboard click 100 ms after a pan is not realistic. No action needed; if you want it tight, set it only for `s` present or for pointerType `mouse`: `if (s) swallowUntil.current = performance.now() + CLICK_WINDOW;`.

## Open issues

None above Polish. The fling guard does not block legitimate taps in the measurements (a tap 135 ms after the last scroll event works). Not verifiable here, so check on a device once: the native-scroll `pointercancel` path, the long-press callout, and the host `bounces`.
