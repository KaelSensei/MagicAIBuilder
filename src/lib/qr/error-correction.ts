/**
 * The error correction of a QR code: Reed–Solomon over the 256 numbers of
 * GF(2^8), so that a scratched or badly lit code still reads.
 *
 * Shared kernel, pure. Used by `qr-code.ts` only. The field is the one of
 * ISO/IEC 18004: x^8 + x^4 + x^3 + x^2 + 1.
 *
 * @module qr/error-correction
 */
const FIELD_POLYNOMIAL = 0x11d;

/** Multiplies two numbers of the field. */
function multiply(one: number, other: number): number {
  let product = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    product = (product << 1) ^ ((product >> 7) * FIELD_POLYNOMIAL);
    if ((other >> bit) & 1) product ^= one;
  }
  return product;
}

/** The polynomial whose roots are the first `degree` powers of two, without its first 1. */
function generator(degree: number): readonly number[] {
  let factors: number[] = [1];
  let root = 1;
  for (let index = 0; index < degree; index += 1) {
    const power = root;
    factors = [...factors, 0].map(
      (factor, place) => factor ^ multiply(factors[place - 1] ?? 0, power)
    );
    root = multiply(root, 2);
  }
  return factors.slice(1);
}

/**
 * The codewords that protect a block of data.
 *
 * @param data - the block, as bytes
 * @param count - how many codewords to add
 */
export function correctionFor(
  data: readonly number[],
  count: number
): readonly number[] {
  const divisor = generator(count);
  let remainder = Array.from({ length: count }, () => 0);
  for (const byte of data) {
    const [first = 0, ...rest] = remainder;
    const factor = byte ^ first;
    remainder = [...rest, 0].map(
      (value, place) => value ^ multiply(divisor[place] ?? 0, factor)
    );
  }
  return remainder;
}
