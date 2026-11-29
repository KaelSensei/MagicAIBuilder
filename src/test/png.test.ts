/**
 * The test PNG reader (`./png`) on images built here byte by byte, for the
 * cases the install icons never reach: both icons are RGB, so the alpha loop
 * of `translucentPixelCount` and the `tRNS` refusal never ran.
 *
 * Layout of the file: PNG specification, sections 5.2 (signature), 5.3
 * (chunks), 11.2.1 (IHDR) and 11.3.2.1 (tRNS),
 * https://www.w3.org/TR/png-3/, read 2026-11-29.
 */
import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { colourAt, decodePng, translucentPixelCount } from "./png";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** IHDR colour types: 2 is RGB, 6 is RGBA. */
type ColourType = 2 | 6;

/** What a built PNG holds. */
interface PngParts {
  readonly width: number;
  readonly height: number;
  readonly colourType: ColourType;
  /** The inflated image stream: each line is a filter byte, then its samples. */
  readonly stream: Buffer;
  /** Chunks written between IHDR and IDAT, such as a `tRNS`. */
  readonly extraChunks?: readonly Buffer[];
}

/** One chunk: its data length, its type, its data and the CRC of type + data. */
function chunk(type: string, data: Buffer): Buffer {
  const typeAndData = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, checksum]);
}

/** A whole PNG file: 8-bit samples, no interlacing. */
function aPng({
  width,
  height,
  colourType,
  stream,
  extraChunks = [],
}: PngParts): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = colourType;
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    ...extraChunks,
    chunk("IDAT", deflateSync(stream)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** The image stream of unfiltered lines: filter type 0 before each line. */
function unfilteredLines(lines: readonly (readonly number[])[]): Buffer {
  return Buffer.from(lines.flatMap((samples) => [0, ...samples]));
}

describe("decodePng", () => {
  it("counts a pixel at alpha 128 as not opaque, and reads its colour without the alpha", () => {
    const png = decodePng(
      aPng({
        width: 2,
        height: 1,
        colourType: 6,
        stream: unfilteredLines([
          [0x7c, 0x3a, 0xed, 255, 0xff, 0xff, 0xff, 128],
        ]),
      }),
      "an RGBA image"
    );

    expect(png.channels).toBe(4);
    expect(translucentPixelCount(png)).toBe(1);
    expect(colourAt(png, 0, 0)).toBe("#7c3aed");
    expect(colourAt(png, 1, 0)).toBe("#ffffff");
  });

  it("refuses an RGB image with a tRNS colour key, which would make some of its pixels transparent", () => {
    // tRNS for colour type 2: one 16-bit sample each for red, green and blue.
    const colourKey = chunk("tRNS", Buffer.from([0, 0xff, 0, 0xff, 0, 0xff]));
    const bytes = aPng({
      width: 1,
      height: 1,
      colourType: 2,
      stream: unfilteredLines([[0xff, 0xff, 0xff]]),
      extraChunks: [colourKey],
    });

    expect(() => decodePng(bytes, "a keyed image")).toThrow(
      "a keyed image has a tRNS chunk"
    );
  });

  it.each([
    ["one byte shorter", [0, 0x7c, 0x3a]],
    ["one byte longer", [0, 0x7c, 0x3a, 0xed, 0]],
  ])(
    "refuses an image stream %s than its header implies, instead of reading wrong pixels",
    (_case, stream) => {
      const bytes = aPng({
        width: 1,
        height: 1,
        colourType: 2,
        stream: Buffer.from(stream),
      });

      expect(() => decodePng(bytes, "a cut image")).toThrow(
        "a cut image inflates to"
      );
    }
  );
});
