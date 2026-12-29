/**
 * The squares of a QR code, and the patterns that do not depend on its text:
 * the three finders, the timing lines, the alignment squares, the format and
 * the version.
 *
 * Shared kernel, pure. Used by `qr-code.ts` and `mask.ts`. A grid is written
 * while it is drawn and never after `qr-code.ts` returned.
 *
 * @module qr/grid
 */
import { alignmentCentres, type QrVersion } from "./versions";

/** Error correction level M, in the format bits. */
const LEVEL_M_BITS = 0b00;

/** A square grid. `dark` holds what is drawn, `reserved` what the text may not use. */
export interface Grid {
  readonly size: number;
  readonly dark: boolean[][];
  readonly reserved: boolean[][];
}

/** The place of a square: its column, then its row, from the top left. */
export type Square = readonly [x: number, y: number];

const squares = (size: number) =>
  Array.from({ length: size }, () => Array.from({ length: size }, () => false));

/** Whether a square is dark. Outside the grid, none is. */
export function isDark({ dark }: Grid, x: number, y: number): boolean {
  return dark[y]?.[x] ?? false;
}

/** Whether a square belongs to a pattern. */
export function isReserved({ reserved }: Grid, x: number, y: number): boolean {
  return reserved[y]?.[x] ?? false;
}

/** Draws one square. */
export function paint({ dark }: Grid, [x, y]: Square, on: boolean): void {
  const row = dark[y];
  if (row && x >= 0 && x < row.length) row[x] = on;
}

/** Draws one square of a pattern, and keeps the text away from it. */
function draw(grid: Grid, [x, y]: Square, on: boolean): void {
  paint(grid, [x, y], on);
  const row = grid.reserved[y];
  if (row && x >= 0 && x < row.length) row[x] = true;
}

interface Rings {
  readonly radius: number;
  /** Which distances to the centre are dark. */
  readonly rings: ReadonlySet<number>;
}

/** Squares inside squares, dark where the distance to the centre is in `rings`. */
function drawRings(
  grid: Grid,
  [centreX, centreY]: Square,
  { radius, rings }: Rings
): void {
  for (let y = -radius; y <= radius; y += 1) {
    for (let x = -radius; x <= radius; x += 1) {
      const ring = Math.max(Math.abs(x), Math.abs(y));
      draw(grid, [centreX + x, centreY + y], rings.has(ring));
    }
  }
}

/** Radius 4 takes the light border in, so that nothing touches a finder. */
const FINDER: Rings = { radius: 4, rings: new Set([0, 1, 3]) };
const ALIGNMENT: Rings = { radius: 2, rings: new Set([0, 2]) };

/** A grid with every pattern, and room kept for the format. */
export function gridFor(version: QrVersion): Grid {
  const { size } = version;
  const grid: Grid = { size, dark: squares(size), reserved: squares(size) };
  for (let place = 0; place < size; place += 1) {
    draw(grid, [6, place], place % 2 === 0);
    draw(grid, [place, 6], place % 2 === 0);
  }
  const far = size - 4;
  for (const corner of [
    [3, 3],
    [far, 3],
    [3, far],
  ] as const) {
    drawRings(grid, corner, FINDER);
  }
  const centres = alignmentCentres(version);
  const last = centres.at(-1);
  for (const x of centres) {
    for (const y of centres) {
      const onAFinder =
        (x === 6 && (y === 6 || y === last)) || (y === 6 && x === last);
      if (!onAFinder) drawRings(grid, [x, y], ALIGNMENT);
    }
  }
  drawFormat(grid, 0);
  if (version.number >= 7) drawVersion(grid, version.number);
  return grid;
}

/** A value followed by the remainder that lets a reader correct it. */
function protectedBits(
  value: number,
  polynomial: number,
  extra: number
): number {
  let remainder = value;
  for (let index = 0; index < extra; index += 1) {
    remainder = (remainder << 1) ^ ((remainder >> (extra - 1)) * polynomial);
  }
  return (value << extra) | remainder;
}

/** Writes, twice, the correction level and which mask was used. */
export function drawFormat(grid: Grid, mask: number): void {
  const bits = protectedBits((LEVEL_M_BITS << 3) | mask, 0x537, 10) ^ 0x5412;
  const isOn = (index: number) => ((bits >> index) & 1) === 1;
  const { size } = grid;
  for (let index = 0; index < 15; index += 1) {
    draw(grid, aroundTheFirstFinder(index), isOn(index));
    if (index < 8) draw(grid, [size - 1 - index, 8], isOn(index));
    else draw(grid, [8, size - 15 + index], isOn(index));
  }
  // The one square that is always dark.
  draw(grid, [8, size - 8], true);
}

/** Down the ninth column, then left along the ninth row, over the timing lines. */
function aroundTheFirstFinder(index: number): Square {
  if (index < 6) return [8, index];
  if (index < 8) return [8, index + 1];
  if (index === 8) return [7, 8];
  return [14 - index, 8];
}

/** Writes, twice, the version of a large code. */
function drawVersion(grid: Grid, version: number): void {
  const bits = protectedBits(version, 0x1f25, 12);
  for (let index = 0; index < 18; index += 1) {
    const isOn = ((bits >> index) & 1) === 1;
    const along = Math.floor(index / 3);
    const across = grid.size - 11 + (index % 3);
    draw(grid, [across, along], isOn);
    draw(grid, [along, across], isOn);
  }
}
