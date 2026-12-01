#!/usr/bin/env python3
"""Writes src/screens/TrainSeats/cars.ts from the Figma read-out of car_scheme (424:11894), Size=300.

Read 2026-11-30 from «ЖД Поезда» (YN4XIpoMGk09u9ylBtDL3o): Стандарт 481:17383, Люкс 481:17577, VIP 481:17788,
VIP-купе 481:17999. Every number below is a Figma position inside the scheme (300 wide). Change the data here and run
    python3 docs/train-seats/gen-cars.py
rather than editing cars.ts by hand.
"""
import pathlib

# seat columns: left pair at x 24 / 80, right pair at x 176 / 232 (seat 44, 12 between, 52 across the aisle)
COLS = (24, 80, 176, 232)

# a row: (y, back, numbers in the four columns; None = no seat there)
STANDARD = dict(
    height=940,
    rows=[
        (101, 'bottom', (52, 51, 1, 2)),
        (153, 'bottom', (50, 49, 3, 4)),
        (205, 'bottom', (48, 47, 5, 6)),
        (257, 'bottom', (46, 45, 7, 8)),
        (309, 'bottom', (44, 43, 9, 10)),
        (361, 'bottom', (42, 41, 11, 12)),
        (413, 'bottom', (None, None, 13, 14)),
        (483, 'bottom', (40, 39, 15, 16)),
        (535, 'bottom', (38, 37, 17, 18)),
        (587, 'bottom', (36, 35, 19, 20)),
        (639, 'bottom', (34, 33, 21, 22)),
        (691, 'bottom', (32, 31, 23, 24)),
        (743, 'bottom', (30, 29, 25, 26)),
        (795, 'bottom', (None, None, 27, 28)),
    ],
    tables=[],
    wc=[(176, 37, 'right'), (176, 847, 'right')],
    services=[(43, 39, 'conductor')],
    dividers=[470],
)

LUX = dict(
    height=990,
    rows=[
        (101, 'top', (4, 3, 2, 1)),
        (177, 'bottom', (8, 7, 6, 5)),
        (229, 'bottom', (12, 11, 10, 9)),
        (281, 'top', (16, 15, 14, 13)),
        (357, 'bottom', (20, 19, 18, 17)),
        (409, 'bottom', (24, 23, 22, 21)),
        (461, 'top', (28, 27, 26, 25)),
        (537, 'bottom', (32, 31, 30, 29)),
        (589, 'bottom', (36, 35, 34, 33)),
        (641, 'top', (40, 39, 38, 37)),
        (717, 'bottom', (44, 43, 42, 41)),
        (769, 'top', (48, 47, 46, 45)),
        (845, 'bottom', (51, None, 49, 50)),
    ],
    tables=[151, 331, 511, 691, 819],
    wc=[(176, 37, 'right'), (176, 897, 'right')],
    services=[(43, 39, 'conductor')],
    dividers=[],
)

VIP = dict(
    height=1006,
    rows=[
        (101, 'top', (25, 26, 24, 23)),
        (181, 'bottom', (28, 27, 21, 22)),
        (237, 'top', (29, 30, 19, 20)),
        (317, 'bottom', (32, 31, 17, 18)),
        (373, 'top', (33, 34, 16, 15)),
        (453, 'bottom', (36, 35, 13, 14)),
        (509, 'top', (37, 38, 12, 11)),
        (589, 'bottom', (40, 39, 9, 10)),
        (645, 'top', (41, 42, 8, 7)),
        (725, 'bottom', (44, 43, 5, 6)),
        (781, 'top', (45, 46, 4, 3)),
        (861, 'bottom', (48, 47, 1, 2)),
    ],
    tables=[153, 289, 425, 561, 697, 833],
    wc=[(7, 37, 'left'), (176, 37, 'right')],
    services=[(43, 915, 'buffet'), (124, 915, 'conductor'), (196, 915, 'luggage')],
    dividers=[],
)

# VIP-купе: six compartments 262 × 140 at x 19, 148 apart, Купе 6 on top
VIPCOUPE = dict(
    height=1082,
    rows=[],
    tables=[],
    wc=[(7, 37, 'left'), (7, 989, 'left')],
    services=[(196, 991, 'conductor')],
    dividers=[],
    compartments=[(n, 19, 101 + 148 * i) for i, n in enumerate((6, 5, 4, 3, 2, 1))],
)

CARS = dict(standard=STANDARD, lux=LUX, vip=VIP, vipcoupe=VIPCOUPE)


def seats(rows):
    out = []
    for y, back, nums in rows:
        for x, n in zip(COLS, nums):
            if n is not None:
                out.append(f"      {{ n: {n}, x: {x}, y: {y}, back: '{back}' }},")
    return out


def car_ts(key, c):
    wc = ', '.join(f"{{ x: {x}, y: {y}, side: '{side}' }}" for x, y, side in c['wc'])
    sv = ', '.join(f"{{ x: {x}, y: {y}, kind: '{kind}' }}" for x, y, kind in c['services'])
    cp = ', '.join(f'{{ n: {n}, x: {x}, y: {y} }}' for n, x, y in c.get('compartments', []))
    body = seats(c['rows'])
    lines = [f'  {key}: {{', f"    type: '{key}',", f"    height: {c['height']},"]
    lines += ['    seats: [', *body, '    ],'] if body else ['    seats: [],']
    lines += [
        f"    tables: [{', '.join(map(str, c['tables']))}],",
        f'    wc: [{wc}],',
        f'    services: [{sv}],',
        f"    dividers: [{', '.join(map(str, c['dividers']))}],",
        f'    compartments: [{cp}],',
        '  },',
    ]
    return lines


HEAD = '''/**
 * Car schemes of the KTZ train, 1:1 with Figma «ЖД Поезда» → component set car_scheme (424:11894), Size=300:
 * Стандарт 481:17383, Люкс 481:17577, VIP 481:17788, VIP-купе 481:17999. Geometry is in scheme px (300 wide).
 *
 * Body («Корпус») 300 × h: `control/bg/accent` at 25 %, with the 46 × 14 couplings top and bottom.
 * Cabin («Салон»): x 7, y 21, 286 × (h − 42), radius 15, `bg/surface`.
 * Seat 44 × 44 (uz_seat Size=44); pairs at x 24 / 80 (left) and 176 / 232 (right), 12 apart, rows 52 apart.
 * `back`: where the backrest is — 'bottom' faces up the car (Стандарт), 'top' sits with its back to the top.
 * Table (uz_table) 100 × 20 under / over a row of seats at x 24 and 176. WC (uz_wc) 117 × 56, open on the wall side.
 * Service (uz_service) 44 × 44, a 20 px grey icon.
 *
 * Generated by docs/train-seats/gen-cars.py from the Figma read-out: change the data there, not this list.
 */
export type CarType = 'standard' | 'lux' | 'vip' | 'vipcoupe';
export type Back = 'top' | 'bottom';
export type SeatGeom = { n: number; x: number; y: number; back: Back };
export type ServiceKind = 'conductor' | 'luggage' | 'buffet';

/** Scheme width, px (Figma car_scheme Size=300). */
export const SCHEME_WIDTH = 300;

export type CarScheme = {
  type: CarType;
  /** Scheme height, px at width 300. */
  height: number;
  seats: SeatGeom[];
  /** y of table pairs (one at x 24, one at x 176), 100 × 20. */
  tables: number[];
  wc: { x: number; y: number; side: 'left' | 'right' }[];
  services: { x: number; y: number; kind: ServiceKind }[];
  /** Thin line across the cabin (the vestibule in Стандарт). */
  dividers: number[];
  /** VIP-купе: whole compartments, 262 × 140 at x 19; numbered from the bottom (Купе 1 is the lowest). */
  compartments: { n: number; x: number; y: number }[];
};

export const SCHEMES: Record<CarType, CarScheme> = {
'''

out = [HEAD.rstrip('\n')]
for k, c in CARS.items():
    out += car_ts(k, c)
out.append('};\n')
dst = pathlib.Path(__file__).resolve().parents[2] / 'src/screens/TrainSeats/cars.ts'
dst.write_text('\n'.join(out))
print(dst, sum(len([n for _, _, ns in c['rows'] for n in ns if n is not None]) for c in CARS.values()), 'seats')
