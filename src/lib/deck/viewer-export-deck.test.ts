/**
 * A visitor's export of a public or shared deck (I-50 requirement 5.2) against
 * the owner's export of the same stored rows: the same text, notes aside.
 *
 * Both sides run for real: the owner's rows go through the builder's own
 * loader (`apiDeckToStoreDeck`), the visitor's through the page's allowlisted
 * rows and `viewerExportDeck`, then both through every exporter.
 */
import { describe, expect, it } from "vitest";
import type { ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import {
  EXPORT_TARGETS,
  exportContextOf,
  exportDeckWithOptions,
  type ExportOptions,
  type ExportTarget,
} from "@/lib/deck/export";
import type { PublicCard } from "@/lib/deck/public-deck";
import { apiDeckToStoreDeck } from "@/lib/deck/store-factories";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";
import { viewerExportOffer } from "./export-offer";
import {
  viewerExportDeck,
  type ViewerExportSource,
} from "./viewer-export-deck";

const OWNER_NOTE = "Cut this before Friday";

/** One stored row, as the owner's builder receives it, with a private note and a price. */
function aStoredRow(
  id: string,
  name: string,
  overrides: Partial<ApiDeckCard> = {}
): ApiDeckCard {
  return {
    ...aDeckCard({ name, category: "artifact" }),
    id,
    deckId: "deck-1",
    scryfallId: `scryfall-${id}`,
    isCommander: false,
    isPartner: false,
    notes: OWNER_NOTE,
    price: 12.5,
    ...overrides,
  };
}

/** Something in every zone an exporter treats differently, in the row order the builder reads. */
const ROWS: readonly ApiDeckCard[] = [
  aStoredRow("a", "Sidar Kondo of Jamuraa", {
    category: "commander",
    isCommander: true,
  }),
  aStoredRow("b", "Vial Smasher the Fierce", {
    category: "commander",
    isCommander: true,
    isPartner: true,
  }),
  aStoredRow("c", "Lurrus of the Dream-Den", { category: "companion" }),
  aStoredRow("d", "Sol Ring", { category: "ramp" }),
  aStoredRow("e", "Fire // Ice", { category: "instant" }),
  aStoredRow("f", "Delver of Secrets // Insectile Aberration", {
    category: "creature",
  }),
  aStoredRow("g", "Plains", { category: "land", quantity: 10 }),
  aStoredRow("h", "Negate", { zone: "sideboard" }),
  aStoredRow("i", "Counterspell", { zone: "maybeboard" }),
];

const LAYOUTS: Readonly<Record<string, string>> = {
  e: "split",
  f: "transform",
};

/** Every printing's facts, as `GET /api/cards/platform` answers them to anyone. */
const CONTEXT = exportContextOf(
  ROWS.map(({ id, scryfallId }) =>
    aCardPlatformInfo({
      scryfallId,
      layout: LAYOUTS[id] ?? "normal",
      setCode: "c21",
      collectorNumber: "263",
    })
  )
);

const EVERYTHING: ExportOptions = {
  includeDescription: true,
  includeConsidering: true,
  includeSideboard: true,
};

/** The deck as the owner's builder holds it once loaded. */
const OWNER_DECK: Deck = apiDeckToStoreDeck({
  ...aDeck({ name: "Lim-Dûl's Vault", description: "How it plays" }),
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  commanderId: null,
  commanderName: null,
  partnerId: null,
  companionId: null,
  cards: [...ROWS],
} satisfies ApiDeck);

/** The owner's deck without the card notes, the one thing a visitor's export leaves out. */
const OWNER_DECK_WITHOUT_NOTES: Deck = {
  ...OWNER_DECK,
  cards: OWNER_DECK.cards.map((card) => ({ ...card, notes: null })),
};

/** The columns both allowlists expose. */
function shownColumns(row: ApiDeckCard) {
  return {
    id: row.id,
    name: row.name,
    manaCost: row.manaCost,
    cmc: row.cmc,
    colorIdentity: row.colorIdentity,
    imageUri: row.imageUri,
    artCropUri: row.artCropUri,
    category: row.category,
    quantity: row.quantity,
    isCommander: row.isCommander,
    isPartner: row.isPartner,
    isGameChanger: row.isGameChanger,
    zone: row.zone,
  };
}

/** A row as the public deck page's allowlist exposes it. */
function publicRow(row: ApiDeckCard): PublicCard {
  return {
    ...shownColumns(row),
    scryfallId: row.scryfallId,
    price: row.price,
  };
}

const PUBLIC_SOURCE: ViewerExportSource = {
  id: "deck-1",
  name: "Lim-Dûl's Vault",
  format: "commander",
  description: "How it plays",
  cards: ROWS.map(publicRow),
};

function exported(deck: Deck, target: ExportTarget) {
  return exportDeckWithOptions(deck, target, {
    context: CONTEXT,
    options: EVERYTHING,
  });
}

describe("a visitor's export of a public deck", () => {
  it.each(EXPORT_TARGETS)(
    "gives the owner's %s file, notes aside",
    (target) => {
      expect(exported(viewerExportDeck(PUBLIC_SOURCE), target)).toEqual(
        exported(OWNER_DECK_WITHOUT_NOTES, target)
      );
    }
  );

  // On their own public page the owner's rows hold their notes and prices.
  it.each(EXPORT_TARGETS)(
    "keeps the owner's card notes and prices out of the %s file on their own page too",
    (target) => {
      const { content } = exported(
        viewerExportDeck({ ...PUBLIC_SOURCE, cards: ROWS }),
        target
      );

      expect(content).not.toContain(OWNER_NOTE);
      expect(content).not.toContain("12.5");
    }
  );

  it("carries no note and no price at all", () => {
    const deck = viewerExportDeck({ ...PUBLIC_SOURCE, cards: ROWS });

    expect(
      deck.cards.filter((card) => card.notes || card.price !== null)
    ).toEqual([]);
  });

  // The exporters read none of the blank fields. A later one that does would
  // then write nothing for a visitor, rather than a made-up value.
  it("leaves blank every fact about a card that no exporter reads", () => {
    const deck = viewerExportDeck({
      ...PUBLIC_SOURCE,
      cards: [
        {
          id: "row-1",
          scryfallId: "sol-ring",
          name: "Sol Ring",
          category: "artifact",
          quantity: 2,
          zone: "sideboard",
          isCommander: false,
          isPartner: false,
        },
      ],
    });

    expect(deck.cards).toEqual([
      {
        id: "row-1",
        scryfallId: "sol-ring",
        name: "Sol Ring",
        category: "artifact",
        quantity: 2,
        zone: "sideboard",
        manaCost: "",
        cmc: 0,
        typeLine: "",
        oracleText: "",
        colorIdentity: [],
        isGameChanger: false,
        isBanned: false,
        price: null,
        imageUri: "",
        artCropUri: "",
      },
    ]);
  });

  // The builder reads its rows by id; a page's rows come in the database's own order.
  it("lists the cards in the owner's order, whatever order the page read them in", () => {
    const reversed = {
      ...PUBLIC_SOURCE,
      cards: PUBLIC_SOURCE.cards.toReversed(),
    };

    expect(exported(viewerExportDeck(reversed), "plaintext")).toEqual(
      exported(OWNER_DECK_WITHOUT_NOTES, "plaintext")
    );
  });
});

describe("a visitor's export of a shared deck", () => {
  const sharedDeck = viewerExportDeck({
    id: "deck-1",
    name: "Lim-Dûl's Vault",
    format: "commander",
    cards: ROWS.map((row) => ({
      ...shownColumns(row),
      typeLine: row.typeLine,
    })),
  });
  const { targets } = viewerExportOffer(sharedDeck);

  it.each(targets)(
    "gives the owner's %s file without the printings, notes aside",
    (target) => {
      expect(exported(sharedDeck, target)).toEqual(
        exported(OWNER_DECK_WITHOUT_NOTES, target)
      );
    }
  );

  it("covers the text lists of the deck sites and the plain text", () => {
    expect(targets).toEqual([
      "moxfield",
      "tappedout",
      "archidekt",
      "goldfish",
      "edhrec",
      "plaintext",
    ]);
  });
});

describe("a stored value this build does not know", () => {
  it("exports as a main-deck card of a Commander deck, so no card goes missing", () => {
    const [row] = PUBLIC_SOURCE.cards;
    const deck = viewerExportDeck({
      ...PUBLIC_SOURCE,
      format: "toString",
      description: null,
      cards: [
        {
          ...row,
          isCommander: false,
          name: "Sol Ring",
          zone: "attic",
          category: "gizmo",
        },
      ],
    });

    expect(deck).toMatchObject({
      format: "commander",
      description: "",
      cards: [{ name: "Sol Ring", zone: "main", category: "other" }],
    });
  });

  it("keeps a format the app knows", () => {
    expect(
      viewerExportDeck({ ...PUBLIC_SOURCE, format: "modern" }).format
    ).toBe("modern");
  });
});
