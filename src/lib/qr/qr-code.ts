/**
 * Draws a text as a QR code: its bytes, at error correction level M.
 *
 * Shared kernel, pure. It exists so that the key of an authenticator app is
 * drawn by our own server and reaches no other service (I-61 requirement 4),
 * without a package for one picture. It writes byte mode only and stops at
 * version 20, 666 bytes: ISO/IEC 18004 has more, and nothing here needs it.
 *
 * @module qr/qr-code
 */
import { correctionFor } from "./error-correction";
import {
  drawFormat,
  gridFor,
  isDark,
  isReserved,
  paint,
  type Grid,
  type Square,
} from "./grid";
import { applyMask, MASKS, penaltyOf } from "./mask";
import {
  dataCodewords,
  lengthBits,
  versionFor,
  type QrVersion,
} from "./versions";

/** A drawn code. Leave four light squares around it. */
export interface QrCode {
  /** Squares a side. */
  readonly size: number;
  /** The dark squares, as the `d` of an SVG path on a grid of `size`. */
  readonly path: string;
}

/**
 * @param text - at most 666 bytes in UTF-8
 * @throws when the text is longer. The message does not repeat it.
 */
export function qrCode(text: string): QrCode {
  const bytes = [...new TextEncoder().encode(text)];
  const version = versionFor(bytes.length);
  if (!version) throw new Error("Too long for a QR code");
  const grid = gridFor(version);
  writeCodewords(grid, interleaved(dataOf(bytes, version), version));
  putBestMask(grid);
  return { size: version.size, path: pathOf(grid) };
}

/** The mode, the length, the bytes, then the filling the standard sets. */
function dataOf(
  bytes: readonly number[],
  version: QrVersion
): readonly number[] {
  const capacity = dataCodewords(version);
  const binary = (value: number, length: number) =>
    value.toString(2).padStart(length, "0");
  const bits = [
    "0100",
    binary(bytes.length, lengthBits(version)),
    ...bytes.map((byte) => binary(byte, 8)),
    "0000",
  ].join("");
  const codewords = (bits.slice(0, capacity * 8).match(/.{1,8}/g) ?? []).map(
    (byte) => Number.parseInt(byte.padEnd(8, "0"), 2)
  );
  const filling = Array.from(
    { length: capacity - codewords.length },
    (_, at) => (at % 2 === 0 ? 0xec : 0x11)
  );
  return [...codewords, ...filling];
}

/** Cuts the data into blocks, protects each one, and deals them out in turn. */
function interleaved(
  data: readonly number[],
  { blocks, correction, codewords }: QrVersion
): readonly number[] {
  const longBlocks = codewords % blocks;
  const shortLength = Math.floor(codewords / blocks) - correction;
  let taken = 0;
  const dataBlocks = Array.from({ length: blocks }, (_, block) => {
    const length = shortLength + (block < blocks - longBlocks ? 0 : 1);
    taken += length;
    return data.slice(taken - length, taken);
  });
  const corrections = dataBlocks.map((block) =>
    correctionFor(block, correction)
  );
  return [...dealt(dataBlocks), ...dealt(corrections)];
}

/** The first of each block, then the second of each, and so on. */
function dealt(blocks: readonly (readonly number[])[]): readonly number[] {
  const longest = Math.max(...blocks.map((block) => block.length));
  return Array.from({ length: longest }, (_, place) =>
    blocks.flatMap((block) => block.slice(place, place + 1))
  ).flat();
}

/** Writes the bits two columns at a time, from the right, up then down. */
function writeCodewords(grid: Grid, codewords: readonly number[]): void {
  let written = 0;
  for (const place of textPlaces(grid)) {
    const codeword = codewords[written >> 3] ?? 0;
    paint(grid, place, ((codeword >> (7 - (written & 7))) & 1) === 1);
    written += 1;
  }
}

/** The free squares, in the order the text takes them. */
function* textPlaces(grid: Grid): Generator<Square> {
  const { size } = grid;
  let goesUp = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    // The timing line fills the seventh column: the pairs step over it.
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const y = goesUp ? size - 1 - step : step;
      if (!isReserved(grid, right, y)) yield [right, y];
      if (!isReserved(grid, right - 1, y)) yield [right - 1, y];
    }
    goesUp = !goesUp;
  }
}

function putBestMask(grid: Grid): void {
  let best = { mask: 0, penalty: Infinity };
  MASKS.forEach((turnsOver, mask) => {
    applyMask(grid, turnsOver);
    drawFormat(grid, mask);
    const penalty = penaltyOf(grid);
    if (penalty < best.penalty) best = { mask, penalty };
    applyMask(grid, turnsOver);
  });
  const chosen = MASKS[best.mask];
  if (chosen) applyMask(grid, chosen);
  drawFormat(grid, best.mask);
}

/** One rectangle for each run of dark squares in a row. */
function pathOf(grid: Grid): string {
  let path = "";
  for (let y = 0; y < grid.size; y += 1) {
    let x = 0;
    while (x < grid.size) {
      let end = x;
      while (isDark(grid, end, y)) end += 1;
      if (end > x) path += `M${x} ${y}h${end - x}v1h-${end - x}z`;
      x = end + 1;
    }
  }
  return path;
}
