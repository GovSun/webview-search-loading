# 002 — Fade the scheme in when it replaces the skeleton, and keep the note's place while loading

- **Status**: DONE
- **Commit**: ed4ab05 (plus the uncommitted 300 px scheme update)
- **Severity**: LOW (the loading state appears on every car change, ~600 ms, and in the Debug «Загрузка схемы» scenario)
- **Category**: Missed opportunity (jarring state change)
- **Estimated scope**: 3 files (`Scheme.tsx`, `Scheme.module.css`, `TrainSeatsScreen.tsx` + `.module.css`), ~30 lines

## Problem

1. `src/screens/TrainSeats/Scheme.tsx:41` swaps the skeleton for the real scheme in one frame
   (`if (loading) return <SchemeSkeleton car={car} />;`). The skeleton card and the scheme now have the same geometry
   (300 × h, seats on the same grid), so a short fade would read as «the seats arrived» instead of a hard cut.
2. `src/screens/TrainSeats/TrainSeatsScreen.tsx:342` — `const showNote = refundable && car === 'standard' && !loading && !noSeats;`
   During loading the note is not rendered, the page uses `.page:not([data-note]) { padding-top: 24px }`, and when loading
   ends the 42 px note + 24 px margin appear above the scheme: everything below jumps down by 58 px in one frame.

## Target

1. The real scheme fades in only when it replaces a skeleton (not on first paint, not on a seat tap):
   `opacity 0 → 1`, `160 ms` (`--motion-duration-fast`), `var(--motion-ease-out)` = `cubic-bezier(0.23, 1, 0.32, 1)`.
   Opacity only, so it also runs with reduced motion (no movement involved).
2. While a Стандарт car with a non-refundable tariff is loading (the note will appear when it loads), the page keeps the
   note's slot: same `noteWrap` block, same height, contents invisible and inert. When loading ends the note fades in
   (opacity 0 → 1, 160 ms, `var(--motion-ease-standard)`), nothing below moves. With «нет мест» the note stays hidden
   as now (that state has no slot).

## Repo conventions to follow

- Durations are written as `calc(var(--motion-duration-fast) * var(--motion-scale))` (see `TrainSeatsScreen.module.css:156`).
- Enter animations in this codebase use `@starting-style` where a node mounts, e.g. add to a class:
  ```css
  .schemeIn {
    transition: opacity calc(var(--motion-duration-fast) * var(--motion-scale)) var(--motion-ease-out);
    @starting-style { opacity: 0; }
  }
  ```
  (iOS 17.5+/Chromium 117+; older engines simply show it at once, which is acceptable.)

## Steps

1. `Scheme.tsx`: remember whether the previous render was the skeleton: `const wasLoading = useRef(loading)`;
   after render `useEffect(() => { wasLoading.current = loading; })`. When rendering the real scheme, add the class
   `s.schemeIn` to the root `div` only if `wasLoading.current` was `true` at render time (read it into a const before the
   effect updates it). Keep `memo`.
2. `Scheme.module.css`: add the `.schemeIn` rule from above.
3. `TrainSeatsScreen.tsx`: split `showNote` into
   `const noteCar = refundable && car === 'standard' && !noSeats;` (the slot exists) and
   `const showNote = noteCar && !loading;` (the note is visible). Render the `noteWrap` when `noteCar`; inside it render
   `<NonRefundableNote …/>` always, wrapped so that while `loading` the wrapper has `data-pending` → `visibility: hidden`
   and `inert` (`inert={loading || undefined}` on the wrapper div). Keep `data-note` on `<main>` = `noteCar`, so the padding
   rule does not change while loading. `measureEnd` reads `[data-note]` — check it still measures the right thing.
4. `TrainSeatsScreen.module.css`: `.noteWrap { transition: opacity calc(var(--motion-duration-fast) * var(--motion-scale)) var(--motion-ease-standard); }`
   and `.noteWrap[data-pending] { visibility: hidden; opacity: 0; }`.
5. `npx tsc --noEmit -p .`

## Boundaries

- Do NOT change the skeleton geometry, the note component, or the no-seats layout.
- Do NOT add a fade to the scheme on seat taps or on first mount.
- If the code differs from the excerpts, STOP and report.

## Verification

- **Mechanical**: `npx tsc --noEmit -p .`; `node scripts/seats-check.mjs` → 0 failed; `node scripts/seats-shot.mjs` → no console errors.
- **Feel check**: Debug → switch Вагон Люкс → Стандарт: the skeleton sits where the scheme will be, the note's slot is
  already there (empty), then seats and the note fade in; nothing jumps. Debug → Сценарий «Загрузка схемы» → «Обычный»: same.
  First open of the page: no fade. With reduced motion: the fades remain (opacity only).
- **Done when**: no vertical shift when loading ends on Стандарт; the scheme fades in only after a skeleton.
