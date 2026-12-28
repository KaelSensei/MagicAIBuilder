/**
 * Pins the QR encoder against published values: the error correction, the
 * format and the version bits, the sizes, and one whole code.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { correctionFor } from "./error-correction";
import { drawFormat, gridFor, isDark } from "./grid";
import { MASKS } from "./mask";
import { qrCode, type QrCode } from "./qr-code";
import { alignmentCentres, dataCodewords, versionFor } from "./versions";

/** The dark squares of a path, as rows of `#` and `.`. */
function drawn({ size, path }: QrCode): readonly string[] {
  const rows = Array.from({ length: size }, () => Array(size).fill("."));
  for (const [, x, y, length] of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
    rows[Number(y)]?.fill("#", Number(x), Number(x) + Number(length));
  }
  return rows.map((row) => row.join(""));
}

function mustFit(bytes: number) {
  const version = versionFor(bytes);
  if (!version) throw new Error("No version");
  return version;
}

describe("error correction", () => {
  // "HELLO WORLD" at 1-M: https://www.thonky.com/qr-code-tutorial/error-correction-coding (read 2026-12-28)
  it("is the published one", () => {
    const data = [
      32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17,
    ];
    expect(correctionFor(data, 10)).toEqual([
      196, 35, 39, 119, 235, 215, 231, 226, 93, 23,
    ]);
  });
});

describe("the sizes at level M", () => {
  // Bytes that fit, ISO/IEC 18004 table 7: https://www.thonky.com/qr-code-tutorial/character-capacities
  it.each([
    [1, 14],
    [2, 26],
    [5, 84],
    [6, 106],
    [7, 122],
    [9, 180],
    [10, 213],
    [14, 362],
    [20, 666],
  ])("version %i holds %i bytes, and no more", (number, bytes) => {
    expect(versionFor(bytes)?.number).toBe(number);
    expect(versionFor(bytes + 1)?.number).not.toBe(number);
  });

  it("stop at version 20", () => {
    expect(versionFor(667)).toBeNull();
    expect(() => qrCode("a".repeat(667))).toThrow(/^Too long for a QR code$/);
  });

  it("place the alignment squares where the standard does", () => {
    expect(alignmentCentres(mustFit(14))).toEqual([]);
    expect(alignmentCentres(mustFit(26))).toEqual([6, 18]);
    expect(alignmentCentres(mustFit(122))).toEqual([6, 22, 38]);
    expect(alignmentCentres(mustFit(362))).toEqual([6, 26, 46, 66]);
    expect(dataCodewords(mustFit(14))).toBe(16);
  });
});

describe("what a reader finds first", () => {
  // The table of format strings: https://www.thonky.com/qr-code-tutorial/format-version-tables
  it.each([
    [0, "101010000010010"],
    [5, "100000011001110"],
    [7, "100101010100000"],
  ])("is level M and mask %i, written twice", (mask, bits) => {
    const grid = gridFor(mustFit(1));
    drawFormat(grid, mask);
    const read = (places: readonly (readonly [number, number])[]) =>
      places.map(([x, y]) => (isDark(grid, x, y) ? "1" : "0")).join("");
    const last = grid.size - 1;
    expect(
      read([
        ...[0, 1, 2, 3, 4, 5, 7, 8].map((x) => [x, 8] as const),
        ...[7, 5, 4, 3, 2, 1, 0].map((y) => [8, y] as const),
      ])
    ).toBe(bits);
    expect(
      read([
        ...[0, 1, 2, 3, 4, 5, 6].map((up) => [8, last - up] as const),
        ...[7, 6, 5, 4, 3, 2, 1, 0].map((left) => [last - left, 8] as const),
      ])
    ).toBe(bits);
    expect(isDark(grid, 8, grid.size - 8)).toBe(true);
  });

  it("is the version of a large code", () => {
    const grid = gridFor(mustFit(122));
    const bits = Array.from({ length: 18 }, (_, index) => {
      const place = 17 - index;
      const along = Math.floor(place / 3);
      const across = grid.size - 11 + (place % 3);
      expect(isDark(grid, along, across)).toBe(isDark(grid, across, along));
      return isDark(grid, across, along) ? "1" : "0";
    }).join("");
    expect(bits).toBe("000111110010010100");
  });
});

// The corner of each mask, as ISO/IEC 18004 draws them: they repeat every six squares or fewer.
describe("the masks", () => {
  it.each([
    [0, "#.#.#. .#.#.# #.#.#. .#.#.# #.#.#. .#.#.#"],
    [1, "###### ...... ###### ...... ###### ......"],
    [2, "#..#.. #..#.. #..#.. #..#.. #..#.. #..#.."],
    [3, "#..#.. ..#..# .#..#. #..#.. ..#..# .#..#."],
    [4, "###... ###... ...### ...### ###... ###..."],
    [5, "###### #..... #..#.. #.#.#. #..#.. #....."],
    [6, "###### ###... ##.##. #.#.#. #.##.# #...##"],
    [7, "#.#.#. ...### #...## .#.#.# ###... .###.."],
  ])("number %i turns over the squares of the standard", (number, corner) => {
    const turnsOver = MASKS[number];
    const places = [0, 1, 2, 3, 4, 5];
    const rows = places.map((y) =>
      places.map((x) => (turnsOver?.(x, y) ? "#" : ".")).join("")
    );
    expect(rows.join(" ")).toBe(corner);
  });
});

/**
 * What jsQR 1.4.0, a reader written by others, read back on 2026-12-28, together
 * with 136 texts of 1 to 666 bytes. It is not a dependency: the codes it read are
 * pinned here instead.
 */
const READ_BACK = [
  "#######.......#######",
  "#.....#..###..#.....#",
  "#.###.#.##.##.#.###.#",
  "#.###.#.#.##..#.###.#",
  "#.###.#.###.#.#.###.#",
  "#.....#.#.#.#.#.....#",
  "#######.#.#.#.#######",
  "........#............",
  "#.#####...#.#.#####..",
  "#.##....#.##...#..#.#",
  "......##..###.#..###.",
  ".#.###.#######...###.",
  "#.#.###.#.#######..##",
  "........###..#.#.##..",
  "#######..#####...#.#.",
  "#.....#.#...##...##.#",
  "#.###.#.#.###.##...##",
  "#.###.#.##....##.....",
  "#.###.#.#..###...##..",
  "#.....#..##.##..###..",
  "#######.####..##...#.",
];

describe("a whole code", () => {
  it("is the one an independent reader read", () => {
    expect(drawn(qrCode("MagicAIBuilder"))).toEqual(READ_BACK);
  });

  // Two block lengths, a drawn version, a two-byte length, the largest code.
  it.each([
    [106, "0a194f00080fdd9d9b6423a1d05e3c8bbd628c819467ec9bf99b961139977e89"],
    [122, "ba9dfaa2f8913793da3df08161304b194d984c314ed185b39a94f8e5a0d2ac7a"],
    [213, "0d2f704d6a8082c8121097810d6edfc65e7ea0c22372d9b5c5b11ad790aba1e5"],
    [666, "ee5c993bb18764901700fbc7fd9514c0430b8bee16d896de5bbcf79cfecbc439"],
  ])("of %i bytes has not changed since it was read", (length, digest) => {
    const { path } = qrCode("a".repeat(length));
    expect(createHash("sha256").update(path).digest("hex")).toBe(digest);
  });

  // Between them they use six masks, and leave room that has to be filled.
  it("of forty texts has not changed since they were read", () => {
    const digest = createHash("sha256");
    for (let length = 1; length <= 40; length += 1) {
      digest.update(qrCode("MagicAIBuilder ".repeat(3).slice(0, length)).path);
    }
    expect(digest.digest("hex")).toBe(
      "3a724b5d2d948ab6035cef48397c594720ae3bfb3f08397882828062b0d23a0c"
    );
  });
});
