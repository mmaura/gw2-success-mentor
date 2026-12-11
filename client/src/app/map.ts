/** Carte : cadrage et tuiles officielles. Fonctions pures ; unités du continent 1 (Tyrie). */
export type Point = [number, number];

/** Centre, et unités du continent par pixel. */
export interface View {
  center: Point;
  scale: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Tile {
  url: string;
  x: number;
  y: number;
  size: number;
}

const TILES = "https://tiles.guildwars2.com/1/1";
const CONTINENT: Point = [81920, 114688];
const SIDE = 256;
const MAX_ZOOM = 7;
/** Échelles permises. */
const CLOSEST = 0.4;
const FARTHEST = 40;
/** Largeur minimale cadrée d'office : assez pour reconnaître les environs. */
const AROUND = 450;
const MARGIN = 1.5;

const bounded = (scale: number): number => Math.min(FARTHEST, Math.max(CLOSEST, scale));

/** La plus proche vue qui montre tous les points. */
export function frame(points: Point[], { width, height }: Size): View {
  const range = (axis: 0 | 1): [number, number] => {
    const all = points.map((p) => p[axis]);
    return [Math.min(...all), Math.max(...all)];
  };
  const [x1, x2] = range(0), [y1, y2] = range(1);
  const across = (from: number, to: number): number => Math.max(AROUND, (to - from) * MARGIN);
  return { center: [(x1 + x2) / 2, (y1 + y2) / 2], scale: bounded(Math.max(across(x1, x2) / width, across(y1, y2) / height)) };
}

export const toScreen = (view: View, size: Size, [x, y]: Point): Point =>
  [(x - view.center[0]) / view.scale + size.width / 2, (y - view.center[1]) / view.scale + size.height / 2];

export const pan = (view: View, dx: number, dy: number): View => ({ ...view, center: [view.center[0] - dx * view.scale, view.center[1] - dy * view.scale] });

/** Le lieu sous `at` (en pixels) ne bouge pas. */
export function zoom(view: View, size: Size, factor: number, at: Point = [size.width / 2, size.height / 2]): View {
  const scale = bounded(view.scale * factor);
  const shift = (axis: 0 | 1, side: number): number => view.center[axis] + (at[axis] - side / 2) * (view.scale - scale);
  return { center: [shift(0, size.width), shift(1, size.height)], scale };
}

/** Tuiles visibles, placées en pixels. */
export function tilesOf(view: View, size: Size): Tile[] {
  const z = Math.max(0, Math.min(MAX_ZOOM, Math.round(MAX_ZOOM - Math.log2(view.scale))));
  const span = SIDE * 2 ** (MAX_ZOOM - z);
  const range = (axis: 0 | 1, side: number): [number, number] => {
    const half = (side / 2) * view.scale;
    return [Math.max(0, Math.floor((view.center[axis] - half) / span)), Math.min(Math.ceil(CONTINENT[axis] / span) - 1, Math.floor((view.center[axis] + half) / span))];
  };
  const [x1, x2] = range(0, size.width), [y1, y2] = range(1, size.height);
  const out: Tile[] = [];
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      const [left, top] = toScreen(view, size, [x * span, y * span]);
      out.push({ url: `${TILES}/${z}/${x}/${y}.jpg`, x: left, y: top, size: span / view.scale });
    }
  }
  return out;
}
