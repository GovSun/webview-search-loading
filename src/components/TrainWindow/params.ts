export type Mode = 'plane' | 'train';

/** `?mode=train` switches the loader to the train window. */
export function readParams(search: string = window.location.search): { mode: Mode } {
  return { mode: new URLSearchParams(search).get('mode') === 'train' ? 'train' : 'plane' };
}
