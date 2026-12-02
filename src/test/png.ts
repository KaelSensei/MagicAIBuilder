/**
 * A small PNG reader for tests that check pixels, such as the opacity of the
 * install icons.
 *
 * The repository has no PNG decoder a test can import: `sharp` is only Next's
 * optional dependency. So this reads the format with `node:zlib`: the IHDR
 * header, the IDAT stream and the five scanline filters (PNG specification,
 * section 9, https://www.w3.org/TR/png-3/#9Filters, read 2026-11-29).
 *
 * It reads 8-bit RGB and RGBA without interlacing, which is what the icons
 * use. Anything else throws, so a test cannot pass on an image it did not
 * actually read.
 */
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

/** A decoded PNG: its size and its samples, row by row, left to right. */
export interface Png {
  readonly width: number;
  readonly height: number;
  /** 3 for RGB, 4 for RGBA. */
  readonly channels: 3 | 4;
  readonly pixels: Uint8Array;
}

/** One chunk of the file: its four-letter type and its data. */
interface Chunk {
  readonly type: string;
  readonly data: Buffer;
}

/** One scanline being rebuilt, with the line above it. */
interface Scanline {
  readonly filter: number;
  readonly filtered: Uint8Array;
  readonly current: Uint8Array;
  readonly previous: Uint8Array;
  readonly bytesPerPixel: number;
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Colour type (IHDR byte 9) to samples per pixel, for the types read here. */
const CHANNELS: ReadonlyMap<number, 3 | 4> = new Map([
  [2, 3],
  [6, 4],
]);

/**
 * Every chunk of a PNG file, in file order.
 *
 * @param bytes The whole file, signature included.
 * @returns The chunks; their CRCs are not checked.
 */
function chunksOf(bytes: Buffer): readonly Chunk[] {
  const chunks: Chunk[] = [];
  let offset = SIGNATURE.length;
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const start = offset + 8;
    chunks.push({
      type: bytes.toString("latin1", offset + 4, start),
      data: bytes.subarray(start, start + length),
    });
    // Length, type and CRC take 12 bytes around the data.
    offset = start + length + 4;
  }
  return chunks;
}

/**
 * The Paeth predictor: whichever neighbour is closest to left + up - upLeft.
 *
 * @returns The predicted byte.
 */
function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const toLeft = Math.abs(estimate - left);
  const toUp = Math.abs(estimate - up);
  const toUpLeft = Math.abs(estimate - upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) return left;
  return toUp <= toUpLeft ? up : upLeft;
}

/**
 * The byte a filter type predicts from the byte's three decoded neighbours.
 *
 * @throws When the filter type is not one of the five the format defines.
 */
function predicted(
  filter: number,
  left: number,
  up: number,
  upLeft: number
): number {
  switch (filter) {
    case 0:
      return 0;
    case 1:
      return left;
    case 2:
      return up;
    case 3:
      return Math.floor((left + up) / 2);
    case 4:
      return paeth(left, up, upLeft);
    default:
      throw new Error(`Unknown PNG filter type ${filter}`);
  }
}

/** Rebuilds one scanline in place from its filtered bytes and the line above. */
function unfilterLine({
  filter,
  filtered,
  current,
  previous,
  bytesPerPixel,
}: Scanline): void {
  for (let index = 0; index < filtered.length; index++) {
    const hasLeft = index >= bytesPerPixel;
    const left = hasLeft ? current[index - bytesPerPixel] : 0;
    const upLeft = hasLeft ? previous[index - bytesPerPixel] : 0;
    current[index] =
      (filtered[index] + predicted(filter, left, previous[index], upLeft)) &
      0xff;
  }
}

/**
 * Reverses the per-line filters of an inflated image stream.
 *
 * @param stream The inflated IDAT data: each line is a filter byte, then its samples.
 * @param png The image's size and channel count.
 * @returns The samples, without the filter bytes.
 */
function unfilter(
  stream: Uint8Array,
  { width, height, channels }: Omit<Png, "pixels">
): Uint8Array {
  const stride = width * channels;
  const pixels = new Uint8Array(stride * height);
  const blankLine = new Uint8Array(stride);
  for (let row = 0; row < height; row++) {
    const start = row * (stride + 1);
    unfilterLine({
      filter: stream[start],
      filtered: stream.subarray(start + 1, start + 1 + stride),
      current: pixels.subarray(row * stride, (row + 1) * stride),
      previous:
        row === 0
          ? blankLine
          : pixels.subarray((row - 1) * stride, row * stride),
      bytesPerPixel: channels,
    });
  }
  return pixels;
}

/**
 * Reads a PNG file into its samples.
 *
 * @param path The file, relative to the working directory or absolute.
 * @returns The decoded image.
 * @throws As {@link decodePng} does.
 */
export function readPng(path: string): Png {
  return decodePng(readFileSync(path), path);
}

/**
 * Decodes the bytes of a PNG file into its samples.
 *
 * @param bytes The whole file, signature included.
 * @param source What the bytes are, such as the file's path, for error messages.
 * @returns The decoded image.
 * @throws When the bytes are not a PNG, or are a kind this reader does not
 *   decode: another bit depth or colour type, interlacing, or a `tRNS`
 *   colour key that would make some RGB pixels transparent.
 */
export function decodePng(bytes: Buffer, source: string): Png {
  if (!bytes.subarray(0, SIGNATURE.length).equals(SIGNATURE)) {
    throw new Error(`${source} is not a PNG file`);
  }
  const chunks = chunksOf(bytes);
  const header = chunks.find(({ type }) => type === "IHDR")?.data;
  const channels = header === undefined ? undefined : CHANNELS.get(header[9]);
  if (
    header === undefined ||
    channels === undefined ||
    header[8] !== 8 ||
    header[12] !== 0
  ) {
    throw new Error(
      `${source} is not an 8-bit, non-interlaced RGB or RGBA PNG`
    );
  }
  if (chunks.some(({ type }) => type === "tRNS")) {
    throw new Error(
      `${source} has a tRNS chunk, which this reader does not apply`
    );
  }
  const size = {
    width: header.readUInt32BE(0),
    height: header.readUInt32BE(4),
    channels,
  };
  return { ...size, pixels: unfilter(imageStream(chunks, size, source), size) };
}

/**
 * The inflated image stream, checked against the header: each of `height`
 * lines is one filter byte, then `width × channels` samples.
 *
 * @param chunks Every chunk of the file; the IDAT ones hold the stream.
 * @param png The image's size and channel count, from its header.
 * @param source What the bytes are, for the error message.
 * @returns The stream, ready to unfilter.
 * @throws When the stream is shorter or longer than the header implies,
 *   which would leave pixels unread or read past the image.
 */
function imageStream(
  chunks: readonly Chunk[],
  { width, height, channels }: Omit<Png, "pixels">,
  source: string
): Buffer {
  const stream = inflateSync(
    Buffer.concat(
      chunks.filter(({ type }) => type === "IDAT").map(({ data }) => data)
    )
  );
  const expected = height * (width * channels + 1);
  if (stream.length !== expected) {
    throw new Error(
      `${source} inflates to ${stream.length} bytes, not the ${expected} its header implies`
    );
  }
  return stream;
}

/**
 * How many pixels are not fully opaque.
 *
 * @param png A decoded image.
 * @returns The count of pixels whose alpha is below 255; 0 for RGB, which has none.
 */
export function translucentPixelCount(png: Png): number {
  if (png.channels === 3) return 0;
  let count = 0;
  for (let alpha = 3; alpha < png.pixels.length; alpha += 4) {
    if (png.pixels[alpha] !== 255) count++;
  }
  return count;
}

/**
 * The colour of one pixel as a lowercase `#rrggbb`, its alpha left out.
 *
 * @param png A decoded image.
 * @param x Column, from 0 at the left.
 * @param y Row, from 0 at the top.
 * @returns The pixel's colour.
 */
export function colourAt(png: Png, x: number, y: number): string {
  const start = (y * png.width + x) * png.channels;
  const hex = [...png.pixels.subarray(start, start + 3)].map((sample) =>
    sample.toString(16).padStart(2, "0")
  );
  return `#${hex.join("")}`;
}
