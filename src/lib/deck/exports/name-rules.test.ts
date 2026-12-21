/**
 * The name each export target reads for a card, from Scryfall's full name and
 * the layout the export context holds for the card's printing (I-50
 * requirements 2.1 and 2.5). Solitary: the rule table is a pure policy.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aCardPlatformInfo } from "@/test/builders/platform";
import type { DeckCard } from "@/lib/deck/types";
import {
  EXPORT_TARGETS,
  NO_EXPORT_CONTEXT,
  exportContextOf,
  type ExportContext,
} from "./contract";
import { exportName, MULTI_NAME_LAYOUTS, NAME_RULES } from "./name-rules";

const PRINTING_ID = "00000000-0000-4000-8000-000000000001";

/** A card of one printing, and an export context giving that printing `layout`. */
function laidOut(
  name: string,
  layout: string | null
): readonly [DeckCard, ExportContext] {
  return [
    aDeckCard({ name, scryfallId: PRINTING_ID }),
    exportContextOf([aCardPlatformInfo({ scryfallId: PRINTING_ID, layout })]),
  ];
}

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
    const [fireIce, context] = laidOut("Fire // Ice", "split");

    expect(exportName("mtgo", fireIce, context)).toBe("Fire/Ice");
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
      const [card, context] = laidOut(name, layout);

      expect(exportName("mtgo", card, context)).toBe(frontFace);
    }
  );

  it.each([
    { layout: "split", name: "Fire // Ice", written: "Fire // Ice" },
    {
      layout: "adventure",
      name: "Bonecrusher Giant // Stomp",
      written: "Bonecrusher Giant // Stomp",
    },
    {
      layout: "transform",
      name: "Delver of Secrets // Insectile Aberration",
      written: "Delver of Secrets",
    },
    {
      layout: "modal_dfc",
      name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
      written: "Shatterskull Smashing",
    },
  ])(
    "writes a $layout card as $written for Cockatrice, which keeps one card per split or adventure and one per face otherwise",
    ({ layout, name, written }) => {
      const [card, context] = laidOut(name, layout);

      expect(exportName("cockatrice", card, context)).toBe(written);
    }
  );

  it.each([
    { layout: "split", name: "Fire // Ice", written: "Fire // Ice" },
    {
      layout: "adventure",
      name: "Bonecrusher Giant // Stomp",
      written: "Bonecrusher Giant",
    },
    {
      layout: "flip",
      name: "Akki Lavarunner // Tok-Tok, Volcano Born",
      written: "Akki Lavarunner",
    },
    {
      layout: "transform",
      name: "Delver of Secrets // Insectile Aberration",
      written: "Delver of Secrets",
    },
  ])(
    "writes a $layout card as $written for XMage, which joins only split cards",
    ({ layout, name, written }) => {
      const [card, context] = laidOut(name, layout);

      expect(exportName("xmage", card, context)).toBe(written);
    }
  );

  it.each([
    { layout: "split", name: "Fire // Ice", written: "Fire // Ice" },
    {
      layout: "adventure",
      name: "Bonecrusher Giant // Stomp",
      written: "Bonecrusher Giant",
    },
    {
      layout: "flip",
      name: "Akki Lavarunner // Tok-Tok, Volcano Born",
      written: "Akki Lavarunner",
    },
    {
      layout: "transform",
      name: "Delver of Secrets // Insectile Aberration",
      written: "Delver of Secrets",
    },
    {
      layout: "modal_dfc",
      name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
      written: "Shatterskull Smashing",
    },
  ])(
    "writes a $layout card as $written for Forge, whose card database joins only split cards",
    ({ layout, name, written }) => {
      const [card, context] = laidOut(name, layout);

      expect(exportName("forge", card, context)).toBe(written);
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps a meld card's name, already one face on Scryfall, for %s",
    (target) => {
      const [bruna, context] = laidOut("Bruna, the Fading Light", "meld");

      expect(exportName(target, bruna, context)).toBe(
        "Bruna, the Fading Light"
      );
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps the full name of a card the context has no facts for, for %s",
    (target) => {
      const fireIce = aDeckCard({
        name: "Fire // Ice",
        scryfallId: PRINTING_ID,
      });

      expect(exportName(target, fireIce, NO_EXPORT_CONTEXT)).toBe(
        "Fire // Ice"
      );
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps the full name of a card stored without a Scryfall id, for %s",
    (target) => {
      const [, context] = laidOut("Fire // Ice", "split");
      const fireIce = aDeckCard({ name: "Fire // Ice" });

      expect(exportName(target, fireIce, context)).toBe("Fire // Ice");
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps the full name of a printing the context knows without a layout, for %s",
    (target) => {
      const [fireIce, context] = laidOut("Fire // Ice", null);

      expect(exportName(target, fireIce, context)).toBe("Fire // Ice");
    }
  );

  it.each(EXPORT_TARGETS)(
    "keeps the full name of a card whose layout no rule covers for %s",
    (target) => {
      const [propaganda, context] = laidOut(
        "Propaganda // Propaganda",
        "reversible_card"
      );

      expect(exportName(target, propaganda, context)).toBe(
        "Propaganda // Propaganda"
      );
    }
  );

  it.each(EXPORT_TARGETS)("keeps a normal card's name for %s", (target) => {
    const [solRing, context] = laidOut("Sol Ring", "normal");

    expect(exportName(target, solRing, context)).toBe("Sol Ring");
  });
});

describe("NAME_RULES", () => {
  it("marks verified exactly the rules read in a client's source code or proven by the app's own import", () => {
    expect(verifiedPairs()).toEqual([
      "mtgo/split",
      "mtgo/adventure",
      "mtgo/flip",
      "mtgo/transform",
      "mtgo/modal_dfc",
      "cockatrice/split",
      "cockatrice/adventure",
      "cockatrice/flip",
      "cockatrice/transform",
      "cockatrice/modal_dfc",
      "cockatrice/meld",
      "xmage/split",
      "xmage/adventure",
      "xmage/flip",
      "xmage/transform",
      "xmage/modal_dfc",
      "forge/split",
      "forge/adventure",
      "forge/flip",
      "forge/transform",
      "forge/modal_dfc",
      "forge/meld",
      "tts/split",
      "tts/adventure",
      "tts/flip",
      "tts/transform",
      "tts/modal_dfc",
      "tts/meld",
      "plaintext/split",
      "plaintext/adventure",
      "plaintext/flip",
      "plaintext/transform",
      "plaintext/modal_dfc",
      "plaintext/meld",
    ]);
  });
});
