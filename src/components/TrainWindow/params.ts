export type Mode = 'plane' | 'train' | 'scan';

/** `?mode=train` switches the loader to the train window, `?mode=scan` opens the passport scan. */
export function readParams(search: string = window.location.search): { mode: Mode } {
  const mode = new URLSearchParams(search).get('mode');
  return { mode: mode === 'train' || mode === 'scan' ? mode : 'plane' };
}
