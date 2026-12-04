/**
 * The name each export target reads for a card, from Scryfall's full name and
 * the card's layout (I-50 requirement 2.5). Solitary: the rule table is a pure
 * policy.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { EXPORT_TARGETS } from "./contract";
import { exportName, MULTI_NAME_LAYOUTS, NAME_RULES } from "./name-rules";

/** Every `target/layout` pair whose rule is marked verified, in table order. */
function verifiedPairs(): readonly string[] {
  return EXPORT_TARGETS.flatMap((target) =>
    MULTI_NAME_LAYOUTS.filter(
      (layout) => NAME_RULES[target][layout].verified
    ).map((layout) => `${target}/${layout}`)
  );
}

describe("exportName", () => {
  it("writes a split card's halves with a bare slash for Magic Online", () => {
    const fireIce = aDeckCard({ name: "Fire // Ice", layout: "split" });

    expect(exportName("mtgo", fireIce)).toBe("Fire/Ice");
  });

  it.each([
    {
      kind: "an adventurer card",
      layout: "adventure",
      name: "Bonecrusher Giant // Stomp",
      frontFace: "Bonecrusher Giant",
    },
    {
      kind: "a flip card",
      layout: "flip",
      name: "Akki Lavarunner // Tok-Tok, Volcano Born",
      frontFace: "Akki Lavarunner",
    },
    {
      kind: "a transforming double-faced card",
      layout: "transform",
      name: "Delver of Secrets // Insectile Aberration",
      frontFace: "Delver of Secrets",
    },
    {
      kind: "a modal double-faced card",
      layout: "modal_dfc",
      name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
      frontFace: "Shatterskull Smashing",
    },
  ])(
    "writes $kind by its front face for Magic Online",
    ({ layout, name, frontFace }) => {
      const card = aDeckCard({ name, layout });

      expect(exportName("mtgo", card)).toBe(frontFace);
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps a meld card's name, already one face on Scryfall, for %s",
    (target) => {
      const bruna = aDeckCard({
        name: "Bruna, the Fading Light",
        layout: "meld",
      });

      expect(exportName(target, bruna)).toBe("Bruna, the Fading Light");
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps the full name of a card stored without a layout for %s",
    (target) => {
      const fireIce = aDeckCard({ name: "Fire // Ice" });

      expect(exportName(target, fireIce)).toBe("Fire // Ice");
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps the full name of a card whose layout no rule covers for %s",
    (target) => {
      const propaganda = aDeckCard({
        name: "Propaganda // Propaganda",
        layout: "reversible_card",
      });

      expect(exportName(target, propaganda)).toBe("Propaganda // Propaganda");
    }
  );

  it.each(EXPORT_TARGETS)("keeps a normal card's name for %s", (target) => {
    const solRing = aDeckCard({ name: "Sol Ring", layout: "normal" });

    expect(exportName(target, solRing)).toBe("Sol Ring");
  });
});

describe("NAME_RULES", () => {
  it("marks verified exactly the rules read in a client's source code", () => {
    expect(verifiedPairs()).toEqual([
      "mtgo/split",
      "mtgo/adventure",
      "mtgo/transform",
      "mtgo/modal_dfc",
      "plaintext/split",
      "plaintext/adventure",
      "plaintext/flip",
      "plaintext/transform",
      "plaintext/modal_dfc",
      "plaintext/meld",
    ]);
  });
});
