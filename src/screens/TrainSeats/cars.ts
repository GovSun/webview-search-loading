/**
 * Car schemes of the KTZ train, 1:1 with Figma «ЖД Поезда» → component set car_scheme (424:11894), Size=280:
 * Стандарт 481:17383, Люкс 481:17577, VIP 481:17788, VIP-купе 481:17999. Geometry is in scheme px (280 wide).
 *
 * Body («Корпус») 280 × h: `control/bg/accent` at 25 %, with the couplings top and bottom.
 * Cabin («Салон»): x 7, y 21, 266 × (h − 42), radius 15, `bg/surface`.
 * Seat 40 × 40 (uz_seat Size=40); pairs at x 23 / 75 (left) and 165 / 217 (right), 12 apart.
 * `back`: where the backrest is — 'bottom' faces up the car (Стандарт), 'top' sits with its back to the top.
 * Table (uz_table) 92 × 18 under / over a row of seats at x 23 and 165. WC (uz_wc) 108 × 52, open on the wall side.
 * Service (uz_service) 40 × 40, a 20 px grey icon.
 *
 * Generated from the Figma read-out; edit the generator in docs/train-seats/ rather than this list by hand.
 */
export type CarType = 'standard' | 'lux' | 'vip' | 'vipcoupe';
export type Back = 'top' | 'bottom';
export type SeatGeom = { n: number; x: number; y: number; back: Back };
export type ServiceKind = 'conductor' | 'luggage' | 'buffet';

export type CarScheme = {
  type: CarType;
  /** Scheme height, px at width 280. */
  height: number;
  seats: SeatGeom[];
  /** y of table pairs (one at x 23, one at x 165), 92 × 18. */
  tables: number[];
  wc: { x: number; y: number; side: 'left' | 'right' }[];
  services: { x: number; y: number; kind: ServiceKind }[];
  /** Thin line across the cabin (the vestibule in Стандарт). */
  dividers: number[];
  /** VIP-купе: whole compartments, 242 × 130 at x 19; numbered from the bottom (Купе 1 is the lowest). */
  compartments: { n: number; x: number; y: number }[];
};

export const SCHEMES: Record<CarType, CarScheme> = {
  standard: {
    type: 'standard',
    height: 876,
    seats: [
    { n: 52, x: 23, y: 97, back: 'bottom' },
    { n: 51, x: 75, y: 97, back: 'bottom' },
    { n: 1, x: 165, y: 97, back: 'bottom' },
    { n: 2, x: 217, y: 97, back: 'bottom' },
    { n: 50, x: 23, y: 145, back: 'bottom' },
    { n: 49, x: 75, y: 145, back: 'bottom' },
    { n: 3, x: 165, y: 145, back: 'bottom' },
    { n: 4, x: 217, y: 145, back: 'bottom' },
    { n: 48, x: 23, y: 193, back: 'bottom' },
    { n: 47, x: 75, y: 193, back: 'bottom' },
    { n: 5, x: 165, y: 193, back: 'bottom' },
    { n: 6, x: 217, y: 193, back: 'bottom' },
    { n: 46, x: 23, y: 241, back: 'bottom' },
    { n: 45, x: 75, y: 241, back: 'bottom' },
    { n: 7, x: 165, y: 241, back: 'bottom' },
    { n: 8, x: 217, y: 241, back: 'bottom' },
    { n: 44, x: 23, y: 289, back: 'bottom' },
    { n: 43, x: 75, y: 289, back: 'bottom' },
    { n: 9, x: 165, y: 289, back: 'bottom' },
    { n: 10, x: 217, y: 289, back: 'bottom' },
    { n: 42, x: 23, y: 337, back: 'bottom' },
    { n: 41, x: 75, y: 337, back: 'bottom' },
    { n: 11, x: 165, y: 337, back: 'bottom' },
    { n: 12, x: 217, y: 337, back: 'bottom' },
    { n: 13, x: 165, y: 385, back: 'bottom' },
    { n: 14, x: 217, y: 385, back: 'bottom' },
    { n: 40, x: 23, y: 451, back: 'bottom' },
    { n: 39, x: 75, y: 451, back: 'bottom' },
    { n: 15, x: 165, y: 451, back: 'bottom' },
    { n: 16, x: 217, y: 451, back: 'bottom' },
    { n: 38, x: 23, y: 499, back: 'bottom' },
    { n: 37, x: 75, y: 499, back: 'bottom' },
    { n: 17, x: 165, y: 499, back: 'bottom' },
    { n: 18, x: 217, y: 499, back: 'bottom' },
    { n: 36, x: 23, y: 547, back: 'bottom' },
    { n: 35, x: 75, y: 547, back: 'bottom' },
    { n: 19, x: 165, y: 547, back: 'bottom' },
    { n: 20, x: 217, y: 547, back: 'bottom' },
    { n: 34, x: 23, y: 595, back: 'bottom' },
    { n: 33, x: 75, y: 595, back: 'bottom' },
    { n: 21, x: 165, y: 595, back: 'bottom' },
    { n: 22, x: 217, y: 595, back: 'bottom' },
    { n: 32, x: 23, y: 643, back: 'bottom' },
    { n: 31, x: 75, y: 643, back: 'bottom' },
    { n: 23, x: 165, y: 643, back: 'bottom' },
    { n: 24, x: 217, y: 643, back: 'bottom' },
    { n: 30, x: 23, y: 691, back: 'bottom' },
    { n: 29, x: 75, y: 691, back: 'bottom' },
    { n: 25, x: 165, y: 691, back: 'bottom' },
    { n: 26, x: 217, y: 691, back: 'bottom' },
    { n: 27, x: 165, y: 739, back: 'bottom' },
    { n: 28, x: 217, y: 739, back: 'bottom' }
    ],
    tables: [],
    wc: [{ x: 165, y: 37, side: 'right' }, { x: 165, y: 787, side: 'right' }],
    services: [{ x: 41, y: 39, kind: 'conductor' }],
    dividers: [438],
    compartments: [],
  },
  lux: {
    type: 'lux',
    height: 920,
    seats: [
    { n: 4, x: 23, y: 97, back: 'top' },
    { n: 3, x: 75, y: 97, back: 'top' },
    { n: 2, x: 165, y: 97, back: 'top' },
    { n: 1, x: 217, y: 97, back: 'top' },
    { n: 8, x: 23, y: 167, back: 'bottom' },
    { n: 7, x: 75, y: 167, back: 'bottom' },
    { n: 6, x: 165, y: 167, back: 'bottom' },
    { n: 5, x: 217, y: 167, back: 'bottom' },
    { n: 12, x: 23, y: 215, back: 'bottom' },
    { n: 11, x: 75, y: 215, back: 'bottom' },
    { n: 10, x: 165, y: 215, back: 'bottom' },
    { n: 9, x: 217, y: 215, back: 'bottom' },
    { n: 16, x: 23, y: 263, back: 'top' },
    { n: 15, x: 75, y: 263, back: 'top' },
    { n: 14, x: 165, y: 263, back: 'top' },
    { n: 13, x: 217, y: 263, back: 'top' },
    { n: 20, x: 23, y: 333, back: 'bottom' },
    { n: 19, x: 75, y: 333, back: 'bottom' },
    { n: 18, x: 165, y: 333, back: 'bottom' },
    { n: 17, x: 217, y: 333, back: 'bottom' },
    { n: 24, x: 23, y: 381, back: 'bottom' },
    { n: 23, x: 75, y: 381, back: 'bottom' },
    { n: 22, x: 165, y: 381, back: 'bottom' },
    { n: 21, x: 217, y: 381, back: 'bottom' },
    { n: 28, x: 23, y: 429, back: 'top' },
    { n: 27, x: 75, y: 429, back: 'top' },
    { n: 26, x: 165, y: 429, back: 'top' },
    { n: 25, x: 217, y: 429, back: 'top' },
    { n: 32, x: 23, y: 499, back: 'bottom' },
    { n: 31, x: 75, y: 499, back: 'bottom' },
    { n: 30, x: 165, y: 499, back: 'bottom' },
    { n: 29, x: 217, y: 499, back: 'bottom' },
    { n: 36, x: 23, y: 547, back: 'bottom' },
    { n: 35, x: 75, y: 547, back: 'bottom' },
    { n: 34, x: 165, y: 547, back: 'bottom' },
    { n: 33, x: 217, y: 547, back: 'bottom' },
    { n: 40, x: 23, y: 595, back: 'top' },
    { n: 39, x: 75, y: 595, back: 'top' },
    { n: 38, x: 165, y: 595, back: 'top' },
    { n: 37, x: 217, y: 595, back: 'top' },
    { n: 44, x: 23, y: 665, back: 'bottom' },
    { n: 43, x: 75, y: 665, back: 'bottom' },
    { n: 42, x: 165, y: 665, back: 'bottom' },
    { n: 41, x: 217, y: 665, back: 'bottom' },
    { n: 48, x: 23, y: 713, back: 'top' },
    { n: 47, x: 75, y: 713, back: 'top' },
    { n: 46, x: 165, y: 713, back: 'top' },
    { n: 45, x: 217, y: 713, back: 'top' },
    { n: 51, x: 23, y: 783, back: 'bottom' },
    { n: 49, x: 165, y: 783, back: 'bottom' },
    { n: 50, x: 217, y: 783, back: 'bottom' }
    ],
    tables: [143, 309, 475, 641, 759],
    wc: [{ x: 165, y: 37, side: 'right' }, { x: 165, y: 831, side: 'right' }],
    services: [{ x: 41, y: 39, kind: 'conductor' }],
    dividers: [],
    compartments: [],
  },
  vip: {
    type: 'vip',
    height: 938,
    seats: [
    { n: 25, x: 23, y: 97, back: 'top' },
    { n: 26, x: 75, y: 97, back: 'top' },
    { n: 24, x: 165, y: 97, back: 'top' },
    { n: 23, x: 217, y: 97, back: 'top' },
    { n: 28, x: 23, y: 171, back: 'bottom' },
    { n: 27, x: 75, y: 171, back: 'bottom' },
    { n: 21, x: 165, y: 171, back: 'bottom' },
    { n: 22, x: 217, y: 171, back: 'bottom' },
    { n: 29, x: 23, y: 223, back: 'top' },
    { n: 30, x: 75, y: 223, back: 'top' },
    { n: 19, x: 165, y: 223, back: 'top' },
    { n: 20, x: 217, y: 223, back: 'top' },
    { n: 32, x: 23, y: 297, back: 'bottom' },
    { n: 31, x: 75, y: 297, back: 'bottom' },
    { n: 17, x: 165, y: 297, back: 'bottom' },
    { n: 18, x: 217, y: 297, back: 'bottom' },
    { n: 33, x: 23, y: 349, back: 'top' },
    { n: 34, x: 75, y: 349, back: 'top' },
    { n: 16, x: 165, y: 349, back: 'top' },
    { n: 15, x: 217, y: 349, back: 'top' },
    { n: 36, x: 23, y: 423, back: 'bottom' },
    { n: 35, x: 75, y: 423, back: 'bottom' },
    { n: 13, x: 165, y: 423, back: 'bottom' },
    { n: 14, x: 217, y: 423, back: 'bottom' },
    { n: 37, x: 23, y: 475, back: 'top' },
    { n: 38, x: 75, y: 475, back: 'top' },
    { n: 12, x: 165, y: 475, back: 'top' },
    { n: 11, x: 217, y: 475, back: 'top' },
    { n: 40, x: 23, y: 549, back: 'bottom' },
    { n: 39, x: 75, y: 549, back: 'bottom' },
    { n: 9, x: 165, y: 549, back: 'bottom' },
    { n: 10, x: 217, y: 549, back: 'bottom' },
    { n: 41, x: 23, y: 601, back: 'top' },
    { n: 42, x: 75, y: 601, back: 'top' },
    { n: 8, x: 165, y: 601, back: 'top' },
    { n: 7, x: 217, y: 601, back: 'top' },
    { n: 44, x: 23, y: 675, back: 'bottom' },
    { n: 43, x: 75, y: 675, back: 'bottom' },
    { n: 5, x: 165, y: 675, back: 'bottom' },
    { n: 6, x: 217, y: 675, back: 'bottom' },
    { n: 45, x: 23, y: 727, back: 'top' },
    { n: 46, x: 75, y: 727, back: 'top' },
    { n: 4, x: 165, y: 727, back: 'top' },
    { n: 3, x: 217, y: 727, back: 'top' },
    { n: 48, x: 23, y: 801, back: 'bottom' },
    { n: 47, x: 75, y: 801, back: 'bottom' },
    { n: 1, x: 165, y: 801, back: 'bottom' },
    { n: 2, x: 217, y: 801, back: 'bottom' }
    ],
    tables: [145, 271, 397, 523, 649, 775],
    wc: [{ x: 7, y: 37, side: 'left' }, { x: 165, y: 37, side: 'right' }],
    services: [{ x: 41, y: 851, kind: 'buffet' }, { x: 116, y: 851, kind: 'conductor' }, { x: 183, y: 851, kind: 'luggage' }],
    dividers: [],
    compartments: [],
  },
  vipcoupe: {
    type: 'vipcoupe',
    height: 1014,
    seats: [],
    tables: [],
    wc: [{ x: 7, y: 37, side: 'left' }, { x: 7, y: 925, side: 'left' }],
    services: [{ x: 183, y: 927, kind: 'conductor' }],
    dividers: [],
    compartments: [6, 5, 4, 3, 2, 1].map((n, i) => ({ n, x: 19, y: 97 + 138 * i })),
  },
};
