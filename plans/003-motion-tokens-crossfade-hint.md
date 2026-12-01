# 003 — Read the caption cross-fade and the hint fade from the DS motion tokens

- **Status**: DONE
- **Commit**: ed4ab05
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 2 files, ~10 lines

## Problem

Two fades hand-type values that the DS already has as tokens (`mtravel-ui/src/tokens/motion.css`:
`--motion-duration-fast: 160ms`, `--motion-ease-standard: cubic-bezier(0.25, 0.1, 0.25, 1)`, `--motion-ease-out: cubic-bezier(0.23, 1, 0.32, 1)`):

```ts
// src/screens/TrainSeats/CrossFade.tsx:10 and :38 — current
{ duration: 160 * scale(), easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)', fill: 'forwards' }
{ duration: 160 * scale(), easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)' }
```
```css
/* src/screens/TrainSeats/TrainSeatsScreen.module.css:212 — current (the «Двигайте схему» hint, an exit) */
transition: opacity calc(200ms * var(--motion-scale)) var(--motion-ease-standard);
```

If the DS tunes its motion tokens, these two drift.

## Target

- CrossFade reads `--motion-duration-fast` (ms) and `--motion-ease-standard` from `document.documentElement` once per change,
  with the current numbers as fallbacks; both animations use them.
- The hint fade (an exit) uses `calc(var(--motion-duration-fast) * var(--motion-scale)) var(--motion-ease-out)`.

## Repo conventions to follow

- `tap.ts` `readMotion()` already reads `--motion-reduce` / `--motion-scale` with one `getComputedStyle` — follow that
  pattern: one `getComputedStyle(document.documentElement)` call, `parseFloat` for the duration (`'160ms'` → 160).

## Steps

1. `CrossFade.tsx`: replace `const scale = () => …` with
   ```ts
   const motion = () => {
     const cs = getComputedStyle(document.documentElement);
     const scale = parseFloat(cs.getPropertyValue('--motion-scale')) || 1;
     const ms = parseFloat(cs.getPropertyValue('--motion-duration-fast')) || 160;
     const easing = cs.getPropertyValue('--motion-ease-standard').trim() || 'cubic-bezier(0.25, 0.1, 0.25, 1)';
     return { duration: ms * scale, easing };
   };
   ```
   and use `{ ...motion(), fill: 'forwards' }` / `motion()` in the two `animate` calls.
2. `TrainSeatsScreen.module.css` `.hint`: `transition: opacity calc(var(--motion-duration-fast) * var(--motion-scale)) var(--motion-ease-out);`

## Boundaries

- Opacity only; do not add blur or movement. Do not touch other transitions.

## Verification

- **Mechanical**: `npx tsc --noEmit -p .`; `node scripts/seats-check.mjs` → 0 failed.
- **Feel check**: select seats 1 → 2 → 3: the caption cross-fades as before (160 ms); scroll the scheme: the hint fades out.
- **Done when**: no hand-typed `160` / `cubic-bezier(0.25, 0.1, 0.25, 1)` / `200ms` left in these two places.
