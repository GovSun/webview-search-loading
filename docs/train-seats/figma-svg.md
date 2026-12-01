# Seat graphics from Figma (exported SVG, colours replaced by the bound tokens)

**2026-11-30: car_scheme moved to Size=300.** uz_seat Size=44 draws the same chair paths ×1.1 (46.2 × 44, x −1.1,
y 0.3 / −0.5 with the back on top; number line y 11 / 19). uz_compartment was redrawn: sofas 72 × 28 (paths in
`src/screens/TrainSeats/Compartment.tsx`), table 72 × 18; in the scheme it is 262 × 140. uz_table 100 × 20, uz_wc 117 × 56,
uz_service 44 × 44 (icon 20 centred). The Size=40 / 242 × 130 notes below are the previous version.

Exported 2026-11-30 from «ЖД Поезда» (YN4XIpoMGk09u9ylBtDL3o). Draw these as inline SVG with `fill="currentColor"`
(or CSS variables) so the state can transition; never ship the hex values.

## uz_seat, Size=40 (417:10678) — box 40 × 40, the chair drawing is 42 × 40 at x −1

Bound tokens: chair fill — Free `bg/sunken-strong` (#E8E8ED), Occupied `control/bg/disabled` (#F5F5F7),
Selected `control/bg/accent` (#2787FB). Number IM-14 SemiBold (Inter Mbank 600 14/1.15), centred; colour Free
`control/text/default`, Occupied `control/text/disabled`, Selected `control/text/inverse`.
Number baseline: Back=Bottom y 22.09 (box centre −2), Back=Top y 30.09 (shifted down 8, away from the backrest).

Back=Bottom (backrest at the bottom, the seat faces up), viewBox 0 0 42 40:
```
M30 31C31.6569 31 33 32.3431 33 34C33 35.6569 31.6569 37 30 37H12C10.3431 37 9 35.6569 9 34C9 32.3431 10.3431 31 12 31H30Z
M29 0C33.4183 0 37 3.58172 37 8V11.5361C35.8046 12.2278 35 13.5196 35 15V27C35 27.6385 35.15 28.2419 35.416 28.7773C34.7053 29.7303 33.7871 30.5183 32.7285 31.0771C32.0138 30.4096 31.0551 30 30 30H12C10.9446 30 9.9853 30.4094 9.27051 31.0771C8.2121 30.5182 7.29364 29.7303 6.58301 28.7773C6.84919 28.2418 7 27.6386 7 27V15C7 13.5196 6.19536 12.2278 5 11.5361V8C5 3.58172 8.58172 0 13 0H29Z
M3 12C4.65685 12 6 13.3431 6 15V27C6 28.6569 4.65685 30 3 30C1.34315 30 4.832e-08 28.6569 0 27V15C1.9328e-07 13.3431 1.34315 12 3 12Z
M39 12C40.6569 12 42 13.3431 42 15V27C42 28.6569 40.6569 30 39 30C37.3431 30 36 28.6569 36 27V15C36 13.3431 37.3431 12 39 12Z
```
Back=Top (backrest at the top), viewBox 0 0 42 40:
```
M32.7285 8.92188C33.787 9.48061 34.7052 10.2688 35.416 11.2217C35.1497 11.7573 35 12.3612 35 13V25C35 26.4802 35.8049 27.7711 37 28.4629V32C37 36.4183 33.4183 40 29 40H13C8.58172 40 5 36.4183 5 32V28.4629C6.19513 27.7712 7 26.4802 7 25V13C7 12.361 6.84943 11.7574 6.58301 11.2217C7.29367 10.2689 8.21216 9.48068 9.27051 8.92188C9.98535 9.58994 10.9444 10 12 10H30C31.0554 10 32.0137 9.58965 32.7285 8.92188Z
M3 10C4.65685 10 6 11.3431 6 13V25C6 26.6569 4.65685 28 3 28C1.34315 28 4.832e-08 26.6569 0 25V13C1.9328e-07 11.3431 1.34315 10 3 10Z
M39 10C40.6569 10 42 11.3431 42 13V25C42 26.6569 40.6569 28 39 28C37.3431 28 36 26.6569 36 25V13C36 11.3431 37.3431 10 39 10Z
M30 3C31.6569 3 33 4.34315 33 6C33 7.65685 31.6569 9 30 9H12C10.3431 9 9 7.65685 9 6C9 4.34315 10.3431 3 12 3H30Z
```
The legend uses the same chair at 20 × 18.125 (scale 20/42).

## uz_compartment (423:11413) — drawn 242 × 130 in the scheme (component 162 × 110, scale the inner art, keep it centred)

Free: fill `bg/surface` + 1 px stroke `bg/sunken-strong`, radius 12; sofas `bg/sunken-strong`; table `bg/sunken-subtle`
with «стол» IM-12 R `text/tertiary`; title «Купе N» IM-12 Medium-ish (12, −0.25) `text/primary`, top centre, baseline y 20.
Occupied: fill `control/bg/disabled` (#F5F5F7), no stroke; sofas and table `bg/sunken-strong`; title and «стол» `control/text/disabled`.
Selected: fill `control/bg/accent`; sofas white (`control/text/inverse`); table `bg/sunken-subtle`; title white.
Inner art (viewBox 0 0 162 110), top sofa then table then bottom sofa:
```
top sofa:  M54.4463 30.5693C54.9743 31.4268 55.9191 32 57 32H61.5V52H57C53.6863 52 51 49.3137 51 46V44.8252C52.1645 44.413 53 43.3057 53 42V34C53 33.3124 52.7661 32.6808 52.377 32.1748C52.9371 31.4986 53.6431 30.9477 54.4463 30.5693Z
           M107.553 30.5693C108.356 30.9476 109.062 31.4986 109.622 32.1748C109.233 32.6807 109 33.3126 109 34V42C109 43.3057 109.835 44.413 111 44.8252V46C111 49.3137 108.314 52 105 52H100.5V32H105C106.081 32 107.025 31.4265 107.553 30.5693Z
           rect 61,32 40×20; rect 55,27 52×4 r2; rect 48,32 4×12 r2; rect 110,32 4×12 r2
table:     rect 47,56 68×16 r4, text «стол» at x 67.7 y 68.4
bottom sofa: M61.5 96H57C55.9194 96 54.9744 96.5726 54.4463 97.4297C53.643 97.0512 52.9371 96.5006 52.377 95.8242C52.7658 95.3183 53 94.6873 53 94V86C53 84.6941 52.1647 83.5859 51 83.1738V82C51 78.6863 53.6863 76 57 76H61.5V96Z
           M105 76C108.314 76 111 78.6863 111 82V83.1738C109.835 83.5859 109 84.6941 109 86V94C109 94.6871 109.233 95.3184 109.622 95.8242C109.062 96.5006 108.356 97.0513 107.553 97.4297C107.025 96.5729 106.08 96 105 96H100.5V76H105Z
           rect 61,76 40×20; rect 55,97 52×4 r2; rect 48,84 4×12 r2; rect 110,84 4×12 r2
```

## uz_table (423:11378): 92 × 18 in the scheme, fill `bg/sunken-subtle`, radius 4, «стол» IM-12 R `text/tertiary`, centred.
## uz_wc (423:11384): 108 × 52, 1 px border `divider/border/default` on three sides (none on the wall side), «WC» IM-16 R `control/text/disabled`, centred.
## uz_service (423:11394): 40 × 40, icon 20 (Dazzle Solid) `control/text/disabled` (#B1B3B5):
```
conductor (user):  M15.9997 7.66699C13.6985 7.66699 11.833 9.53247 11.833 11.8337C11.833 14.1348 13.6985 16.0003 15.9997 16.0003C18.3009 16.0003 20.1663 14.1348 20.1663 11.8337C20.1663 9.53247 18.3009 7.66699 15.9997 7.66699Z M15.9997 16.8337C12.3178 16.8337 9.33301 19.8184 9.33301 23.5003C9.33301 23.9606 9.7061 24.3337 10.1663 24.3337H21.833C22.2932 24.3337 22.6663 23.9606 22.6663 23.5003C22.6663 19.8184 19.6816 16.8337 15.9997 16.8337Z   (viewBox 0 0 32 32)
luggage:           M20.167 11.0003H18.5003V8.50033C18.5003 8.04199 18.1253 7.66699 17.667 7.66699H14.3337C13.8753 7.66699 13.5003 8.04199 13.5003 8.50033V11.0003H11.8337C10.917 11.0003 10.167 11.7503 10.167 12.667V21.8337C10.167 22.7503 10.917 23.5003 11.8337 23.5003C11.8337 23.9587 12.2087 24.3337 12.667 24.3337C13.1253 24.3337 13.5003 23.9587 13.5003 23.5003H18.5003C18.5003 23.9587 18.8753 24.3337 19.3337 24.3337C19.792 24.3337 20.167 23.9587 20.167 23.5003C21.0837 23.5003 21.8337 22.7503 21.8337 21.8337V12.667C21.8337 11.7503 21.0837 11.0003 20.167 11.0003ZM13.917 21.0003H12.667V13.5003H13.917V21.0003ZM16.6253 21.0003H15.3753V13.5003H16.6253V21.0003ZM17.2503 11.0003H14.7503V8.91699H17.2503V11.0003ZM19.3337 21.0003H18.0837V13.5003H19.3337V21.0003Z   (viewBox 0 0 32 32)
buffet (mug-sauser): see docs/train-seats/buffet.svg
```
