export type Mode = 'plane' | 'train' | 'scan' | 'seats';

/** `?mode=train` switches the loader to the train window, `?mode=scan` opens the passport scan, `?mode=seats` the train seat selection. */
export function readParams(search: string = window.location.search): { mode: Mode } {
  const mode = new URLSearchParams(search).get('mode');
  return { mode: mode === 'train' || mode === 'scan' || mode === 'seats' ? mode : 'plane' };
}
