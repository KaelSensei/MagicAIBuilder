/**
 * The sizes a QR code comes in, for error correction level M: a code still reads
 * with about 15% of it hidden.
 *
 * Shared kernel, pure data of ISO/IEC 18004, tables 7 and 9. Used by the other
 * files of this folder.
 *
 * @module qr/versions
 */

/** One size, from 1 (21 squares a side) up. */
export interface QrVersion {
  readonly number: number;
  /** Squares a side. */
  readonly size: number;
  /** How many blocks the data is cut into. */
  readonly blocks: number;
  /** Error correction codewords of each block. */
  readonly correction: number;
  /** Codewords of data and correction together. */
  readonly codewords: number;
}

/** Blocks, and correction codewords of each, for versions 1 to 20 at level M. */
const LEVEL_M: readonly (readonly [blocks: number, correction: number])[] = [
  [1, 10],
  [1, 16],
  [1, 26],
  [2, 18],
  [2, 24],
  [4, 16],
  [4, 18],
  [4, 22],
  [5, 22],
  [5, 26],
  [5, 30],
  [8, 22],
  [9, 22],
  [9, 24],
  [10, 24],
  [10, 28],
  [11, 28],
  [13, 26],
  [14, 26],
  [16, 26],
];

const VERSIONS: readonly QrVersion[] = LEVEL_M.map(
  ([blocks, correction], index) => {
    const number = index + 1;
    return {
      number,
      size: number * 4 + 17,
      blocks,
      correction,
      codewords: Math.floor(dataModules(number) / 8),
    };
  }
);

/** Squares left for data once the patterns and the format are drawn. */
function dataModules(version: number): number {
  const all = (16 * version + 128) * version + 64;
  if (version < 2) return all;
  const alignments = Math.floor(version / 7) + 2;
  const withAlignments = all - (25 * alignments - 10) * alignments + 55;
  return version < 7 ? withAlignments : withAlignments - 36;
}

/** Codewords left for the text once the correction is taken out. */
export function dataCodewords(version: QrVersion): number {
  return version.codewords - version.blocks * version.correction;
}

/** Bits that say how long the text is, in byte mode. */
export function lengthBits(version: QrVersion): number {
  return version.number < 10 ? 8 : 16;
}

/** The smallest version that holds `bytes` bytes, or null past the last one. */
export function versionFor(bytes: number): QrVersion | null {
  return (
    VERSIONS.find(
      (version) =>
        // Four bits name the byte mode.
        4 + lengthBits(version) + bytes * 8 <= dataCodewords(version) * 8
    ) ?? null
  );
}

/** Where the centres of the small squares stand, on both axes. */
export function alignmentCentres({
  number,
  size,
}: QrVersion): readonly number[] {
  if (number === 1) return [];
  const count = Math.floor(number / 7) + 2;
  const step = Math.ceil((number * 4 + 4) / (count * 2 - 2)) * 2;
  const fromTheEnd = Array.from(
    { length: count - 1 },
    (_, index) => size - 7 - index * step
  );
  return [6, ...fromTheEnd.reverse()];
}
