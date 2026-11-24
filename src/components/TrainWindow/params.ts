export type Mode = 'plane' | 'train';
export type Wall = 'graphite' | 'blue' | 'sand';

export const WALLS: readonly Wall[] = ['graphite', 'blue', 'sand'];

/** `?mode=train` switches the loader to the train window, `?wall=graphite|blue|sand` picks its wall. */
export function readParams(search: string = window.location.search): { mode: Mode; wall: Wall } {
  const q = new URLSearchParams(search);
  const wall = q.get('wall');
  return {
    mode: q.get('mode') === 'train' ? 'train' : 'plane',
    wall: WALLS.find((w) => w === wall) ?? 'graphite',
  };
}
