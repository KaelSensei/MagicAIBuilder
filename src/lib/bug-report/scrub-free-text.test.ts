/**
 * What the free text of a problem report loses before it is sent and before it
 * is stored (I-52 requirement 3.5).
 */
import { describe, expect, it } from "vitest";
import { REMOVED, scrubFreeText } from "./scrub-free-text";

const HEX = "0123456789abcdef";
const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const BASE64 = `${LETTERS}${DIGITS}+/`;
const BASE64_URL = `${LETTERS}${DIGITS}-_`;

/** How many values each property is checked against. */
const RUNS = 300;

/**
 * A seeded generator, so that a failing case fails again on the next run: the
 * "mulberry32" sequence.
 */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** `RUNS` strings over an alphabet, each between `min` and `max` characters long. */
function samples(
  alphabet: string,
  { min, max, seed }: { min: number; max: number; seed: number }
): readonly string[] {
  const random = seededRandom(seed);
  const below = (limit: number) => Math.floor(random() * limit);
  return Array.from({ length: RUNS }, () =>
    Array.from({ length: min + below(max - min + 1) }, () =>
      alphabet.charAt(below(alphabet.length))
    ).join("")
  );
}

/** The values still readable in a sentence once it is scrubbed. */
function leaked(values: readonly string[]): readonly string[] {
  return values.filter(
    (value) =>
      scrubFreeText(`The page broke: ${value} and then stopped.`) !==
      `The page broke: ${REMOVED} and then stopped.`
  );
}

describe("the free text of a problem report", () => {
  it("loses any e-mail address", () => {
    const names = samples(`${LETTERS}${DIGITS}._%+-`, {
      min: 1,
      max: 24,
      seed: 1,
    });
    const hosts = samples("abcdefghij0123456789", { min: 1, max: 12, seed: 2 });
    const addresses = names.map(
      (name, index) => `${name}@${hosts[index]}.example.org`
    );

    expect(leaked(addresses)).toEqual([]);
  });

  it("keeps the full stop after an e-mail address", () => {
    expect(scrubFreeText("Write to ana@example.org.")).toBe(
      `Write to ${REMOVED}.`
    );
  });

  it("loses any bearer value, whatever the case of the word", () => {
    const tokens = samples(BASE64_URL, { min: 20, max: 60, seed: 3 });

    expect(leaked(tokens.map((token) => `Bearer ${token}9`))).toEqual([]);
    expect(leaked(tokens.map((token) => `bearer ${token}9`))).toEqual([]);
  });

  it("loses any string shaped like a JSON web token", () => {
    const parts = samples(BASE64_URL, { min: 4, max: 40, seed: 4 });

    expect(
      leaked(parts.map((part) => `eyJhbGciOi${part}.eyJzdWIi${part}.${part}`))
    ).toEqual([]);
  });

  it("loses any long hexadecimal run", () => {
    expect(leaked(samples(HEX, { min: 24, max: 128, seed: 5 }))).toEqual([]);
    expect(
      leaked(samples(HEX.toUpperCase(), { min: 24, max: 128, seed: 6 }))
    ).toEqual([]);
  });

  it("loses any long base64 run, padded or not, in either alphabet", () => {
    const standard = samples(BASE64, { min: 44, max: 200, seed: 7 });
    const forAddresses = samples(BASE64_URL, { min: 44, max: 200, seed: 8 });

    expect(leaked(standard)).toEqual([]);
    expect(leaked(standard.map((run) => `${run}==`))).toEqual([]);
    expect(leaked(forAddresses)).toEqual([]);
  });

  it("loses any key of letters and digits from 32 characters", () => {
    const keys = samples(`${LETTERS}${DIGITS}`, { min: 32, max: 39, seed: 10 });

    expect(leaked(keys)).toEqual([]);
  });

  it("loses the token of a gift link too", () => {
    expect(
      scrubFreeText("See https://site.test/fr/wishlist/x9Kd2?page=2")
    ).toBe(`See https://site.test/fr/wishlist/${REMOVED}?page=2`);
  });

  it("loses the key of a giver's private link, whatever it looks like", () => {
    expect(
      scrubFreeText("See https://site.test/wishlist/manage#sol-ring please")
    ).toBe(`See https://site.test/wishlist/${REMOVED} please`);
  });

  it("loses the token of a share link and keeps the rest of the address", () => {
    expect(scrubFreeText("See https://site.test/fr/share/x9Kd2 please")).toBe(
      `See https://site.test/fr/share/${REMOVED} please`
    );
  });

  it("gives the same text when it is scrubbed twice", () => {
    const texts = samples(`${BASE64}@.- \n=`, { min: 1, max: 400, seed: 9 });

    expect(
      texts.filter(
        (text) => scrubFreeText(scrubFreeText(text)) !== scrubFreeText(text)
      )
    ).toEqual([]);
  });

  it.each([
    "Asmoranomardicadaistinaculdacar shows the wrong mana cost",
    "Bearer of the Heavens and Standard Bearer are not found",
    "I have 1/1 tokens @ the end step, 40 life, 99+1 cards",
    "https://scryfall.com/card/ltr/246/the-one-ring-of-the-lord-of-the-rings",
    "The import of https://moxfield.com/decks/0PMb3dQ-kEW8kvXCEtN5lA stops",
    "« Où est ma carte ? » demande l’écran\nde recherche…",
  ])("keeps what a player writes about the game: %s", (text) => {
    expect(scrubFreeText(text)).toBe(text);
  });

  it("drops the characters a database column refuses, and keeps line breaks", () => {
    expect(scrubFreeText("one\u0000\ntwo\tthree\u001b\ud83d")).toBe(
      "one\ntwo\tthree"
    );
  });
});
