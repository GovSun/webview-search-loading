# Выбор места в поезде — webview prototype

Figma «ЖД Поезда» (`YN4XIpoMGk09u9ylBtDL3o`), section «Выбор места» `482:17602`. Renders of the key frames are in
`docs/train-seats/figma/*.png` (393 wide, 1:1) — the visual target. Exact scheme geometry is already in
`src/screens/TrainSeats/cars.ts`; seat / compartment / table / WC / service drawings are in `docs/train-seats/figma-svg.md`.

Route: `?mode=seats` in this project (`webview-search-loading`), like `?mode=scan`. Phone: full viewport. Desktop: the
393 × 852 device frame with the status-bar mock (see how `App.tsx` does `?mode=scan`).

## Rules (from MTravel/CLAUDE.md — binding)

- DS `@mtravel/ui` is the source of truth. Use its components as they are: `Appbar` (+ `AppbarButton`), `Button`
  (loading state), `FloatingContainer` + `FloatingPrice`, `Snackbar` (`snackbar()` + host), `BottomSheet`, `Cell`,
  `Divider`, `Skeleton`, `RollingNumber`/`SwapNumber` if they fit the total, DS icons from `@mtravel/ui` icons.
  Read their `.tsx`/`.mdx`/stories in `../mtravel-ui/src/components/*` before using them.
- If a DS component cannot express what the design needs (e.g. `FloatingPrice` has no plain caption line under the
  price), change it **in `mtravel-ui`** (component + story + mdx + check), keep the change minimal and backwards
  compatible, then use it. Run `npm run typecheck` there. Do not copy DS components into this project.
- Colours, radii, spacing, type, motion: DS tokens only (`--color-*`, `--control-*`, `--divider-*`, `--radius-*`,
  `--spacing-*`, `--font-im-*` + `--tracking-im-*`, `--motion-*`). No raw hex where a token exists.
- Screen-specific content is drawn here: the car scheme, seats, compartments, tables, WC, service icons, the
  vertical hint. They are local Figma components of the train file (`car_scheme`, `uz_seat`, `uz_compartment`…),
  not DS.
- The Figma DS «Info block» (`Невозвратный билет`) has **no code in mtravel-ui** — the user had its code removed on
  2026-11-19. Build it here as a small local component `NonRefundableNote` on the DS `--info-block-*` tokens and say so
  in a comment. Do not add InfoBlock back to mtravel-ui.
- Motion: `mtravel-ui/src/docs/Motion.mdx` — feedback on pointer-down, UI motion ≤ 300 ms, interruptible,
  transform/opacity only, `prefers-reduced-motion` fallbacks.
- Reuse the scan screen's helpers where they fit (`src/screens/PassportScan/native.ts` for haptics/back via the app
  bridge, `DebugPanel` look). If you share them, move them to `src/lib/` and update the scan imports.

## Layout (Стандарт, 393 wide; values from the Figma frame)

Screen background `--color-bg-sunken-subtle`. Top block is white:

1. **Appbar** — DS Appbar, Type Default, subtitle on, `rightIcons={1}`, back button left (chevron-left 24).
   Title IM-16 B «Выберите места» («Выберите купе» for VIP-купе), subtitle IM-14 R «Бишкек — Балыкчы · сб, 20 июн».
2. **Wagon row** — bg `--control-bg-on-surface`, padding 16, gap 16, items centred:
   - left, width 120: «Вагон 3» IM-20 B `text/primary`; under it (gap 4) the DS `train-car` icon 20 (Middle for
     Стандарт, Front for Люкс, Rear for VIP and VIP-купе; colour `control/icon/tertiary`) + «Стандарт» IM-14 R;
   - a vertical hairline 42.5 high, `--divider-border-default`;
   - two equal columns, gap 4 inside: «150 ⃀» IM-16 SB + «за место» IM-14 R `text/secondary`;
     «46 из 52» IM-16 SB + «мест свободно» IM-14 R `text/secondary`. The free count is live (it changes when a
     seat is taken during booking).
3. DS **Divider** Full.
4. **Legend** — bg surface, padding 12 16, gap 16; items: the chair drawn at 20 × 18 + IM-12 M label, gap 6:
   Свободно (free colours) · Занято (occupied) · Выбрано (selected).
5. **NonRefundableNote** (Стандарт only) — 16 below the header, side margins 16, min-height 40 (42 with border),
   bg `--info-block-bg-error`, 1 px border `rgba(27,27,27,.04)`-equivalent token if one exists, radius full,
   padding 4 4 4 6, gap 8: leading 32 box (padding 6) with the `ticket-train` icon 20 (DS icon if present, else the
   closest DS ticket icon), text IM-14 S «Невозвратный билет», trailing 32 box with `chevron-right` 16 (stroke 1.5,
   `control/icon/tertiary`; Figma 2026-11-30 switched the bar to the DS Info block 955:62750 Tone=Error Size=Compact,
   before it was a blue `circle-information`). Tap anywhere on it → the «Невозвратные билеты» Bottom Sheet.
6. **Scheme** — 300 wide (Figma 2026-11-30, car_scheme Size=300; was 280), centred (x 46.5). 24 below the note (or below the header when there is no note), 24
   above the footer. Body = `control/bg/accent` at 25 % with the couplings (16 × 8 tabs centred top and bottom —
   see the renders), cabin `bg/surface` radius 15 inset 7/21. Everything inside is positioned from `cars.ts`.
7. **Hint** (Figma «Подсказка» 1140:70360, aligned in every frame 2026-11-30) — a 46 px column at the right edge
   (393: x 347–393; narrower screens: the gap between the scheme and the edge, hidden below 360), running from the legend
   down to the end of the scheme. Text rotated 90° (reads top→bottom) IM-12 R `text/tertiary` «Двигайте схему, чтобы
   увидеть весь вагон», a 14 px double-chevron before and after, 6 apart. It starts 80 below the legend and is **sticky**:
   it scrolls up with the page while the wagon block leaves, then stays 80 under the stuck legend until the scheme ends.
   It no longer fades out.
8. **Footer** — DS FloatingContainer (bar fixed at the bottom, white, padding 12 16 16, home indicator space via
   the DS safe-area handling): left the price IM-24 B + caption IM-16 R `control/text/tertiary`; right DS Button
   Primary, the size closest to Figma's 48 (check the DS sizes), min-width 148, «Продолжить».

## Seats

`uz_seat` Size 44 (box 44 × 44; the chair art is the 42 × 40 drawing from `figma-svg.md` ×1.1 = 46.2 × 44 at x −1.1).
Seats in a pair 12 apart, rows 52 apart. Number IM-14 SemiBold centred, its 16 px line at y 11; for back=top at y 19
(8 px lower, away from the backrest).

| State | chair | number |
| --- | --- | --- |
| free | `--color-bg-sunken-strong` | `--control-text-default` |
| occupied | `--control-bg-disabled` | `--control-text-disabled` |
| selected | `--control-bg-accent` | `--control-text-inverse` |

Compartment (VIP-купе): 262 × 140 at x 19, 148 apart, radius/md; inside, centred on x 131: title «Купе N» IM-12 M at y 9,
sofa 72 × 28 at y 34.3, table 72 × 18 (radius/xs, «стол» IM-12 R) at y 73.7, sofa (turned over) at y 103 — art in
`figma-svg.md`. States as for seats (free: white with a 1 px `divider/border/default` stroke; selected: sofas
`control/bg/on-surface`). Купе 1 is the lowest, Купе 6 the top. Table (uz_table) 100 × 20, WC 117 × 56, service 44 × 44.

Seats and compartments are `<button>`s: `aria-label="Место 5, свободно"`, `aria-pressed`, occupied ones
`aria-disabled` (still focusable is fine, tap does nothing but the «nope» feedback). Hit area ≥ 44 is not possible
inside the grid; the 44 box (Size=44) now meets it — make sure nothing else steals the tap.

## Data per car (prototype data, `data.ts`)

| car | wagon | price | unit | free / total | occupied (Figma) |
| --- | --- | --- | --- | --- | --- |
| standard | Вагон 3 · Стандарт | 150 ⃀ | за место | 46 из 52 | 9, 10, 15, 16, 47, 48 |
| lux | Вагон 10 · Люкс | 500 ⃀ | за место | 37 из 51 | 9, 10, 15, 16, 19, 20, 27, 28, 35, 36, 43, 44, 47, 48 |
| vip | Вагон 12 · VIP | 800 ⃀ | за место | 12 из 48 | all except 1, 2, 19, 20, 21, 22, 23, 24, 29, 30, 41, 42 |
| vipcoupe | Вагон 15 · VIP-купе | 6 000 ⃀ | за купе | 2 из 6 «купе свободно» | all except Купе 4, 5 |

Check the occupied lists against the renders (`figma/*.png`) and fix them if a render disagrees. Money format:
thin groups with a regular space and the som sign `⃀` (U+20C0): «1 000 ⃀», «12 000 ⃀». Russian plurals with DS
`pluralize`: место/места/мест, купе.

## Logic

- Tap a free seat → selected; tap a selected seat → free. Selection order is kept; the caption lists seat numbers
  sorted ascending.
- Limit: 5 seats (Figma's maximum case), 2 compartments in VIP-купе. A tap over the limit does not select; it shows
  the «nope» feedback and a DS snackbar (tone info) «Можно выбрать не больше 5 мест» / «…не больше 2 купе».
  This limit is a prototype assumption — keep it in one constant.
- Footer:
  - nothing selected: «0 ⃀» + «Выберите места на схеме» («Выберите купе» for VIP-купе), button disabled;
  - Стандарт: «300 ⃀» + «2 места»; Люкс / VIP: «1 000 ⃀» + «2 места» (only the count, never the seat numbers); VIP-купе: «6 000 ⃀» + «Купе 5 · до 6
    человек», two: «12 000 ⃀» + «Купе 4 и 5 · до 12 человек».
  - The sum animates when it changes (DS RollingNumber / SwapNumber if one fits the footer price, else a short
    vertical swap ≤ 240 ms); the caption cross-fades.
- «Продолжить» → booking: button `loading`, seats are not tappable, ~1.2 s (debug-adjustable). Outcomes (debug):
  - success → DS snackbar success «Места забронированы на 15 минут» and, inside the app, the bridge message
    `{ type: 'cta', action: 'checkout' }`;
  - taken → the most recently selected seat becomes occupied and is deselected, the free count drops by one, error
    snackbar «Место 14 уже купили — выберите другое» (with the real number), the seat gets the «nope» feedback;
  - fail → error snackbar «Не получилось забронировать место», subtitle «Попробуйте ещё раз»; selection kept.
- No free seats (debug scenario, or when every seat is occupied): the footer shows the text «В этом вагоне мест нет»
  (IM-12/14 `text/tertiary`, above the button) and a DS Secondary button 52 full width «Выбрать другой вагон» (in the
  prototype it switches to Люкс). Free count «0 из 52».
- Loading the scheme (debug scenario, and ~600 ms every time the car changes): a white card 300 × h (radius/xl,
  padding 40 24) with DS Skeleton blocks 44 × 44 in the seat grid, 8 between rows (see `figma/standard-loading.png`;
  VIP-купе: six 262 × 140 blocks), legend and header stay, footer price «0 ⃀», button disabled.
- «Невозвратные билеты» Bottom Sheet (DS BottomSheet, header top-left, title IM-20 B): cells with icon 32 —
  ✕ (`icon/error`) «Билеты в «Стандарт» нельзя вернуть или обменять»; ✕ «Если не сможете поехать, деньги не
  вернутся»; ✓ (`icon/success`) «Зато дешевле — 150 ⃀ за место»; ✓ «Вернуть можно билеты в Люкс, VIP и VIP-купе — за
  48 часов до отправления»; small text «Так установил перевозчик КТЖ»; primary action «Понятно». Render:
  `figma/nonrefundable-sheet.png` (it shows 3 rows; the component has the 4 above — use the 4).
- Back: bridge `{ type: 'back' }` inside the app, else `history.back()`.

## Scroll

The page scrolls as a whole (the scheme is taller than the screen). Appbar sticky at the top. The wagon row scrolls
away under it. The legend sticks right under the appbar; when it is stuck, a hairline (`--divider-border-default`)
appears under it (opacity transition, no layout shift). The footer stays fixed; when the scheme passes under it the
DS FloatingContainer shadow shows (use the DS prop), when the page is scrolled to the very end it may drop the shadow.
Bottom padding = footer height + 24 so the last row and WC clear the footer. Snackbars appear at the top under the
appbar as in `figma/standard-taken.png` (DS host placement). No scroll jumps when the footer content changes height.

## Micro-interactions (Emil Kowalski / Apple fluid interface bar)

- Seat pointer-down: scale 0.92 in 100 ms (`--motion-ease-out`), release back in 240 ms; colour/number colour
  transition 160 ms. Select → a short scale pop 1 → 1.06 → 1 (≤ 220 ms) + light haptic; deselect → no pop, soft
  haptic. Interruptible (transitions, not keyframes, for the press; WAAPI for the pop is fine).
- «Nope» (occupied seat, over the limit, taken during booking): horizontal shake ±3 px, 2 cycles, ≤ 240 ms, + an
  error-style haptic. No colour flash.
- No 300 ms tap delay (`touch-action: manipulation`), no text selection, no tap highlight, no accidental selection
  while scrolling: a seat only toggles on a tap (pointerup without more than ~8 px of movement), never on a pan.
- Reduced motion: no scale/shake/pop; colours still change.
- Haptics through the bridge as in the scan screen (`haptic('light'|'soft'|'error'|'success')`).

## Debug panel (`?debug=0` hides it), same look as the scan one

- Вагон: Стандарт / Люкс / VIP / VIP-купе (switching shows the loading skeleton briefly).
- Сценарий: Обычный / Нет мест / Загрузка схемы (stays until changed).
- Бронирование: Успех / Место заняли / Ошибка; delay 1 с / 3 с.
- Невозвратный билет: on/off (Стандарт).
- Query params mirror the panel for direct links: `car=`, `scenario=`, `booking=`.

## Checks you must add and keep green

- `scripts/seats-check.mjs` (playwright-core + the cached Chromium, like `scripts/scan-shot.mjs`): selection and
  totals for every car, plural captions, the limit, booking success / taken / fail, no seats, loading, sticky legend
  hairline after scroll, hint fades, footer never covers the last seat row, a pan over the scheme does not toggle
  seats, no console errors.
- `scripts/seats-shot.mjs`: 393 × 852 @2x screenshots of each state into `docs/train-seats/shots/` (full-page too),
  compared by eye with `docs/train-seats/figma/*.png`.
- `npx tsc -b` and `npm run build` pass.
