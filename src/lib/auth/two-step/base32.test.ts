/** Pins base 32 against the vectors of RFC 4648 and Crockford's alphabet. */
import { describe, expect, it } from "vitest";
import { APP_ALPHABET, HAND_ALPHABET, toBase32 } from "./base32";

describe("base 32", () => {
  // https://www.rfc-editor.org/rfc/rfc4648#section-10, the vector without padding.
  it("writes the published vector", () => {
    expect(toBase32(Buffer.from("fooba"), APP_ALPHABET)).toBe("MZXW6YTB");
  });

  it("writes every bit of longer bytes", () => {
    const secret = Buffer.from("12345678901234567890");
    expect(toBase32(secret, APP_ALPHABET)).toBe(
      "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    );
    expect(toBase32(Buffer.alloc(5, 0xff), APP_ALPHABET)).toBe("77777777");
  });

  it("has 32 different characters, none that reads as another", () => {
    expect(new Set(APP_ALPHABET).size).toBe(32);
    expect(new Set(HAND_ALPHABET).size).toBe(32);
    expect(HAND_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it("refuses bytes whose last bits would be lost", () => {
    expect(() => toBase32(Buffer.alloc(16), APP_ALPHABET)).toThrow();
  });
});
