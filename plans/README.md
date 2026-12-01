# Animation plans — seat selection (`?mode=seats`)

Written 2026-11-30 by the `improve-animations` audit of `src/screens/TrainSeats` after the scheme moved to 300 px / 44 px seats.

| # | Plan | Severity | Status |
| --- | --- | --- | --- |
| 001 | [Seat pop and shake: per-keyframe easing](001-seat-cue-keyframe-easing.md) | HIGH | DONE |
| 002 | [Scheme fades in after the skeleton; the note keeps its place while loading](002-scheme-reveal-after-skeleton.md) | LOW | DONE |
| 003 | [Caption cross-fade and hint fade on DS motion tokens](003-motion-tokens-crossfade-hint.md) | LOW | DONE |

Order: 001 → 002 → 003. No dependencies between them; 002 and 003 both touch `TrainSeatsScreen.module.css` (different rules).

Checked and left as they are: the seat press `scale(0.92)` 70 / 240 ms (spec decision, asymmetric, interruptible), seat colour
transitions 160 ms, the note press, the footer sum (DS `SwapNumber`: counts in place, 300 ms ease-out cubic, reduced motion
shows the value at once), the legend divider fade, reduced-motion handling (no scale / pop / shake, colours and opacity stay).

Later the same day the hint became sticky and stays visible (Figma 1140:70360), so the hint fade from plan 003 is gone; the caption cross-fade part of 003 stands.
