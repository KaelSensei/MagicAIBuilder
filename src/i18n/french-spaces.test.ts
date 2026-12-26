/** The spaces French typography ties to its punctuation. */
import { describe, expect, it } from "vitest";
import { withFrenchSpaces } from "./french-spaces";

const NBSP = "\u00a0";

/** The one message, once its spaces are tied. */
function tied(text: string): unknown {
  return withFrenchSpaces({ text }).text;
}

describe("withFrenchSpaces", () => {
  it.each([
    ["Pourquoi ?", `Pourquoi${NBSP}?`],
    ["Enregistré !", `Enregistré${NBSP}!`],
    ["Rien ici ; revenez", `Rien ici${NBSP}; revenez`],
    ["Commandant : {name}", `Commandant${NBSP}: {name}`],
    ["ex. « v1 budget »", `ex. «${NBSP}v1 budget${NBSP}»`],
  ])("keeps the punctuation of %j on its word's line", (text, expected) => {
    expect(tied(text)).toBe(expected);
  });

  it.each([
    "{average, number, ::.0}",
    "https://example.test/a?b=c:d",
    "Une phrase, sans rien à lier.",
    "{count, plural, one {# carte} other {# cartes}}",
  ])("leaves %j as it is", (text) => {
    expect(tied(text)).toBe(text);
  });

  it("reaches the messages of every level and keeps their keys", () => {
    expect(withFrenchSpaces({ a: { b: "Oui ?" }, c: "Non" })).toEqual({
      a: { b: `Oui${NBSP}?` },
      c: "Non",
    });
  });
});
