# 001 — Give the seat pop and shake per-keyframe easing

- **Status**: DONE
- **Commit**: ed4ab05 (plus the uncommitted 300 px scheme update)
- **Severity**: HIGH
- **Category**: Easing & duration
- **Estimated scope**: 1 file (`src/screens/TrainSeats/tap.ts`), ~25 lines

## Problem

The selection pop and the «nope» shake are WAAPI keyframe animations with ONE strong ease-out over the whole timeline.
WAAPI applies the `easing` option to the overall progress, not to each segment, so the keyframes land far too early:

```ts
// src/screens/TrainSeats/tap.ts:83-101 — current
const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
if (cue.kind === 'pop') {
  // 1 → 1.06 → 1, ≤ 220 ms
  el.animate([start, { transform: `scale(${1 + 0.06 * amplitude})`, offset: 0.4 }, { transform: 'scale(1)' }], { duration: 200 * m.scale, easing: ease });
} else {
  // ±3 px, two cycles, 240 ms, no colour flash
  el.animate(
    [
      start,
      { transform: 'translateX(-3px)', offset: 0.2 },
      { transform: 'translateX(3px)', offset: 0.45 },
      { transform: 'translateX(-3px)', offset: 0.7 },
      { transform: 'translateX(3px)', offset: 0.88 },
      { transform: 'translateX(0)' },
    ],
    { duration: 240 * m.scale, easing: ease },
  );
}
```

Measured on that curve: the pop reaches its 1.06 peak at **20 ms** of 200 (a jump, not a pop), and the shake's four swings
land at 11 / 28 / 50 / 81 ms of 240 — the «no» is a twitch in the first 80 ms followed by a 160 ms creep back from +3 px.
This is the most frequent interaction on the screen (every seat tap), so it sets how the whole screen feels.

## Target

Overall timeline `linear`; each segment carries its own easing (a keyframe's `easing` applies from that keyframe to the next).
Same durations, same amplitudes as the spec (pop 1 → 1.06 → 1 ≤ 220 ms; shake ±3 px, two cycles, ≤ 240 ms):

```ts
// target
const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'; // = --motion-ease-out
const IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)'; // strong ease-in-out for on-screen movement
if (cue.kind === 'pop') {
  // grow 80 ms (ease-out: starts at once), settle 120 ms (ease-in-out)
  el.animate(
    [
      { ...start, easing: OUT },
      { transform: `scale(${1 + 0.06 * amplitude})`, offset: 0.4, easing: IN_OUT },
      { transform: 'scale(1)' },
    ],
    { duration: 200 * m.scale, easing: 'linear' },
  );
} else {
  // two even cycles, the second smaller (damped like the iOS wrong-password shake), 48 ms per swing
  const swing = 'cubic-bezier(0.45, 0, 0.55, 1)'; // symmetric sine-like in-out for an oscillation
  el.animate(
    [
      { ...start, easing: swing },
      { transform: 'translateX(-3px)', offset: 0.2, easing: swing },
      { transform: 'translateX(3px)', offset: 0.4, easing: swing },
      { transform: 'translateX(-2px)', offset: 0.6, easing: swing },
      { transform: 'translateX(2px)', offset: 0.8, easing: swing },
      { transform: 'translateX(0)' },
    ],
    { duration: 240 * m.scale, easing: 'linear' },
  );
}
```

## Repo conventions to follow

- Motion scale: every duration is multiplied by `m.scale` (`--motion-scale`, slow-motion in Debug) — keep it.
- Reduced motion: `playCue` returns early when `m.reduce` — keep it.
- Interruptibility: `start` is the on-screen transform of a running cue (`getComputedStyle(el).transform`), running cues are
  cancelled first — keep that block exactly; only spread `start` into the first keyframe as shown.
- Update the two comments above the calls to say what the timing now is («grow 80 ms, settle 120 ms», «two even cycles…»).

## Steps

1. In `src/screens/TrainSeats/tap.ts`, inside `playCue`, replace the `const ease = …` line and both `el.animate(...)` calls
   with the target code above. Nothing else in the file changes.
2. Run `npx tsc --noEmit -p .` in `webview-search-loading` (expect no output).

## Boundaries

- Do NOT touch the press transition in `Scheme.module.css` (`scale(0.92)`, 70 / 240 ms) — it is a spec decision.
- Do NOT change amplitudes beyond the target (pop 0.06 × amplitude, shake 3 → 2 px), durations, or `useCue` / `useTap`.
- If `playCue` no longer matches the excerpt, STOP and report.

## Verification

- **Mechanical**: `npx tsc --noEmit -p .` clean; `node scripts/seats-check.mjs` → 0 failed.
- **Feel check** (`http://localhost:5186/?mode=seats`, Debug → slow motion ×10 if present, or DevTools Animations at 10 %):
  - Tap a free seat: the chair visibly grows for ~80 ms, then settles; no instant jump to the peak.
  - Tap an occupied seat (e.g. 9): four even swings left-right, the second pair smaller, ending centred — no slow drift at the end.
  - Tap the same seat 5× fast: each new cue starts from where the chair is, no snap.
  - Toggle `prefers-reduced-motion`: no pop, no shake; colours still change.
- **Done when**: both cues use `easing: 'linear'` on the timeline with per-keyframe easings as above, checks green.
