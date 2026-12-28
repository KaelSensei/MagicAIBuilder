/**
 * The eight masks of a QR code. A mask turns some squares over so that the text
 * never looks like a pattern, nor leaves large areas of one colour; the code
 * uses the one that reads best.
 *
 * Shared kernel, pure. Used by `qr-code.ts` only. Rules and points:
 * ISO/IEC 18004, section 7.8.
 *
 * @module qr/mask
 */
import { isDark, isReserved, paint, type Grid } from "./grid";

/** Which squares each mask turns over. The place in the list is its number. */
export const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Turns over the squares of the text that a mask names. Doing it twice undoes it. */
export function applyMask(
  grid: Grid,
  turnsOver: (x: number, y: number) => boolean
): void {
  for (let y = 0; y < grid.size; y += 1) {
    for (let x = 0; x < grid.size; x += 1) {
      if (isReserved(grid, x, y) || !turnsOver(x, y)) continue;
      paint(grid, [x, y], !isDark(grid, x, y));
    }
  }
}

/** Two shapes a reader could take for a finder: 1:1:3:1:1 with a light side. */
const LIKE_A_FINDER = ["10111010000", "00001011101"] as const;

/** How hard a grid is to read. The lowest is the best. */
export function penaltyOf(grid: Grid): number {
  const places = Array.from({ length: grid.size }, (_, place) => place);
  const write = (isOn: boolean) => (isOn ? "1" : "0");
  const rows = places.map((y) =>
    places.map((x) => write(isDark(grid, x, y))).join("")
  );
  const columns = places.map((x) =>
    places.map((y) => write(isDark(grid, x, y))).join("")
  );
  const lines = [...rows, ...columns];
  const points = lines.reduce(
    (total, line) => total + longRuns(line) + falseFinders(line),
    0
  );
  return points + sameSquares(rows) + imbalance(rows.join(""));
}

/** Three points for five squares of one colour in a row, one more for each after. */
function longRuns(line: string): number {
  const runs = line.match(/0{5,}|1{5,}/g) ?? [];
  return runs.reduce((points, run) => points + run.length - 2, 0);
}

function falseFinders(line: string): number {
  let points = 0;
  for (let start = 0; start + 11 <= line.length; start += 1) {
    const shape = line.slice(start, start + 11);
    if (LIKE_A_FINDER.some((finder) => finder === shape)) points += 40;
  }
  return points;
}

/** Three points for each two by two block of one colour. */
function sameSquares(rows: readonly string[]): number {
  let points = 0;
  rows.forEach((row, y) => {
    const next = rows[y + 1];
    if (next === undefined) return;
    for (let x = 0; x + 1 < row.length; x += 1) {
      const block = row.slice(x, x + 2) + next.slice(x, x + 2);
      if (block === "0000" || block === "1111") points += 3;
    }
  });
  return points;
}

/** Ten points for each 5% away from as many dark squares as light ones. */
function imbalance(all: string): number {
  const dark = all.replaceAll("0", "").length;
  return Math.floor(Math.abs(dark * 20 - all.length * 10) / all.length) * 10;
}
