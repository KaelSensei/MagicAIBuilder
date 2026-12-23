/**
 * Bulk Edit of a deck that kept a commander its format does not have (`setFormat` keeps the card in
 * its slot). CR 903.3 gives a commander to the Commander variants only, so the text lists the card
 * under Deck and its line is worth one copy, held by the slot: the row stays while the text asks
 * for the card, with its printing and its note.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { buildScryfallNameIndex } from "@/lib/scryfall/name-index";
import {
  isEmptyBulkEdit,
  namesToLookUp,
  planBulkEdit,
  resolveBulkEdit,
} from "./bulk-edit";
import { ALL_FORMATS, FORMAT_CONFIG } from "./formats";
import { parseTextDecklist } from "./import";
import type { Deck } from "./types";

const TYMNA = aDeckCard({ id: "tymna", name: "Tymna the Weaver" });
const THRASIOS = aDeckCard({ id: "thrasios", name: "Thrasios, Triton Hero" });
const LURRUS = aDeckCard({ id: "lurrus", name: "Lurrus of the Dream-Den" });
const BOLT = aDeckCard({ id: "bolt", name: "Lightning Bolt", quantity: 4 });

/** A Modern deck led by Tymna while it was a Commander deck. */
function leftoverDeck(fields: Partial<Deck> = {}): Deck {
  return aDeck({
    format: "modern",
    commander: TYMNA,
    cards: [BOLT],
    ...fields,
  });
}

/** Plans this text against the deck. */
function planOf(deck: Deck, text: string) {
  return planBulkEdit(deck, parseTextDecklist(text));
}

/** Plans this text and resolves it, every name it looks up being found. */
function resolved(deck: Deck, text: string) {
  const plan = planOf(deck, text);
  const cards = namesToLookUp(plan).map((name) =>
    aScryfallCard({
      id: `${name}-printing`,
      name,
      keywords: name === LURRUS.name ? ["Companion"] : [],
    })
  );
  return resolveBulkEdit(plan, buildScryfallNameIndex(cards), deck.format);
}

const CONSTRUCTED = ALL_FORMATS.filter(
  (format) => !FORMAT_CONFIG[format].hasCommander
);

describe("the text of a deck that kept a commander its format does not have", () => {
  it.each(CONSTRUCTED)(
    "changes nothing in %s when it lists the card under Deck",
    (format) => {
      const plan = planOf(
        leftoverDeck({ format }),
        "Deck\n1 Tymna the Weaver\n4 Lightning Bolt"
      );

      expect(isEmptyBulkEdit(plan)).toBe(true);
    }
  );

  it("changes nothing when it still has the Commander and Partner headings", () => {
    const plan = planOf(
      leftoverDeck({ partner: THRASIOS }),
      "Commander\n1 Tymna the Weaver\n\nPartner\n1 Thrasios, Triton Hero\n\nDeck\n4 Lightning Bolt"
    );

    expect(isEmptyBulkEdit(plan)).toBe(true);
  });

  it("adds a line typed under the card without taking it for a partner", () => {
    expect(
      resolved(
        leftoverDeck(),
        "Commander\n1 Tymna the Weaver\n1 Goblin Guide\n\nDeck\n4 Lightning Bolt"
      )
    ).toMatchObject({
      status: "ready",
      edit: {
        removedCardIds: [],
        quantityChanges: [],
        additions: [
          { card: { name: "Goblin Guide" }, quantity: 1, zone: "main" },
        ],
        commandZone: null,
      },
    });
  });

  it("adds to the deck the copies asked beyond the one it holds", () => {
    expect(
      planOf(leftoverDeck(), "3 Tymna the Weaver\n4 Lightning Bolt")
    ).toEqual({
      removedCardIds: [],
      quantityChanges: [],
      printingChanges: [],
      additions: [{ name: "Tymna the Weaver", quantity: 2, zone: "main" }],
      commandZone: null,
    });
  });

  it("counts it with the other copies of the deck, and takes those off first", () => {
    const others = aDeckCard({ id: "others", name: TYMNA.name, quantity: 3 });
    const deck = leftoverDeck({ cards: [others] });

    expect(isEmptyBulkEdit(planOf(deck, "4 Tymna the Weaver"))).toBe(true);
    expect(planOf(deck, "2 Tymna the Weaver")).toMatchObject({
      quantityChanges: [{ cardId: "others", quantity: 1 }],
      commandZone: null,
    });
    expect(planOf(deck, "1 Tymna the Weaver")).toMatchObject({
      removedCardIds: ["others"],
      commandZone: null,
    });
  });

  it("removes the card with its line, and keeps the other one's", () => {
    expect(
      resolved(
        leftoverDeck({ partner: THRASIOS }),
        "1 Thrasios, Triton Hero\n4 Lightning Bolt"
      )
    ).toMatchObject({
      status: "ready",
      edit: {
        removedCardIds: [],
        additions: [],
        commandZone: {
          clearedSlots: ["commander", "companion"],
          cards: [],
          patch: { commanderId: null, commanderName: null },
        },
      },
    });
  });

  it("does not take a copy of the sideboard for it", () => {
    expect(
      planOf(
        leftoverDeck({ cards: [] }),
        "Deck\n4 Lightning Bolt\n\nSideboard\n1 Tymna the Weaver"
      )
    ).toMatchObject({
      additions: [
        { name: "Lightning Bolt", zone: "main" },
        { name: "Tymna the Weaver", quantity: 1, zone: "sideboard" },
      ],
      commandZone: { commander: { kind: "empty" } },
    });
  });

  // CR 702.139a: a companion needs no commander outside the Commander variants.
  it("keeps the companion when the card leaves", () => {
    expect(
      resolved(
        leftoverDeck({ companion: LURRUS }),
        "Companion\n1 Lurrus of the Dream-Den\n\nDeck\n4 Lightning Bolt"
      )
    ).toMatchObject({
      status: "ready",
      edit: { commandZone: { clearedSlots: ["commander", "partner"] } },
    });
  });

  it("seats no commander from a heading, and adds the card to the deck", () => {
    expect(
      planOf(
        leftoverDeck({ commander: null }),
        "Commander\n1 Ugin, the Ineffable\n\nDeck\n4 Lightning Bolt"
      )
    ).toMatchObject({
      additions: [{ name: "Ugin, the Ineffable", quantity: 1, zone: "main" }],
      commandZone: null,
    });
  });
});

describe("the text of a deck whose format has a commander", () => {
  it.each(["commander", "brawl", "oathbreaker"] as const)(
    "still takes the commander out of its slot in %s when it is listed under Deck",
    (format) => {
      expect(
        planOf(
          leftoverDeck({ format }),
          "Deck\n1 Tymna the Weaver\n4 Lightning Bolt"
        )
      ).toMatchObject({
        additions: [{ name: "Tymna the Weaver", quantity: 1, zone: "main" }],
        commandZone: { commander: { kind: "empty" } },
      });
    }
  );
});
