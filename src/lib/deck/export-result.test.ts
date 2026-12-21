/**
 * The export contract (I-50 requirement 1): every target returns its content,
 * a file name, a MIME type and a notice for each card it drops or moves.
 */
import { describe, expect, it } from "vitest";
import {
  EXPORT_TARGETS,
  exportArchidekt,
  exportArena,
  exportCockatrice,
  exportContextOf,
  exportDeck,
  exportEdhrec,
  exportForge,
  exportGoldfish,
  exportMoxfield,
  exportMTGO,
  exportPlainText,
  exportTableText,
  exportTappedOut,
  exportXmage,
  NO_EXPORT_CONTEXT,
  type ExportContext,
  type ExportNotice,
  type ExportTarget,
} from "@/lib/deck/export";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

function card(name: string, overrides: Partial<DeckCard> = {}): DeckCard {
  return aDeckCard({ id: name, name, ...overrides });
}

/** A deck with a card in every zone the exporters treat differently. */
const EVERY_ZONE: Deck = aDeck({
  name: "Kenrith Goodstuff",
  commander: card("Sidar Kondo of Jamuraa"),
  partner: card("Vial Smasher the Fierce"),
  companion: card("Lurrus of the Dream-Den"),
  cards: [
    card("Sol Ring"),
    card("Negate", { quantity: 3, zone: "sideboard" }),
    card("Counterspell", { quantity: 2, zone: "maybeboard" }),
  ],
});

const COMPANION_LEFT_OUT: ExportNotice = {
  kind: "cardDropped",
  cardName: "Lurrus of the Dream-Den",
  quantity: 1,
  from: "companion",
};
const SIDEBOARD_LEFT_OUT: ExportNotice = {
  kind: "cardDropped",
  cardName: "Negate",
  quantity: 3,
  from: "sideboard",
};
const CONSIDERING_LEFT_OUT: ExportNotice = {
  kind: "cardDropped",
  cardName: "Counterspell",
  quantity: 2,
  from: "maybeboard",
};

/** The notice of the copies of a card written without a printing. */
function printingMissing(cardName: string, quantity = 1): ExportNotice {
  return { kind: "printingMissing", cardName, quantity };
}

/** The targets whose text a caller can ask for alone; a Tabletop Simulator file is only downloaded. */
type TextTarget = Exclude<ExportTarget, "tts">;

const TEXT_OF: Readonly<
  Record<TextTarget, (deck: Deck, context: ExportContext) => string>
> = {
  moxfield: exportMoxfield,
  arena: exportArena,
  mtgo: exportMTGO,
  cockatrice: exportCockatrice,
  xmage: exportXmage,
  forge: exportForge,
  tabletext: exportTableText,
  tappedout: exportTappedOut,
  archidekt: exportArchidekt,
  goldfish: exportGoldfish,
  edhrec: exportEdhrec,
  plaintext: exportPlainText,
};

describe("exportDeck", () => {
  it.each(
    EXPORT_TARGETS.filter((target): target is TextTarget => target !== "tts")
  )("returns the %s text export as its content", (target) => {
    expect(exportDeck(EVERY_ZONE, target, NO_EXPORT_CONTEXT).content).toBe(
      TEXT_OF[target](EVERY_ZONE, NO_EXPORT_CONTEXT)
    );
  });

  it("names a text export after the deck and the target, as plain text", () => {
    const result = exportDeck(EVERY_ZONE, "tappedout", NO_EXPORT_CONTEXT);

    expect(result.fileName).toBe("kenrith_goodstuff_tappedout.txt");
    expect(result.mimeType).toBe("text/plain");
  });

  it("names the MTGO export a .dek XML file", () => {
    const result = exportDeck(EVERY_ZONE, "mtgo", NO_EXPORT_CONTEXT);

    expect(result.fileName).toBe("kenrith_goodstuff.dek");
    expect(result.mimeType).toBe("application/xml");
  });

  it("reports nothing for plain text and Moxfield, which keep every card", () => {
    expect(
      exportDeck(EVERY_ZONE, "plaintext", NO_EXPORT_CONTEXT).notices
    ).toEqual([]);
    expect(
      exportDeck(EVERY_ZONE, "moxfield", NO_EXPORT_CONTEXT).notices
    ).toEqual([]);
  });

  it("reports each companion, Sideboard and Considering card TappedOut leaves out", () => {
    expect(
      exportDeck(EVERY_ZONE, "tappedout", NO_EXPORT_CONTEXT).notices
    ).toEqual([COMPANION_LEFT_OUT, SIDEBOARD_LEFT_OUT, CONSIDERING_LEFT_OUT]);
  });

  it.each<ExportTarget>(["goldfish", "edhrec"])(
    "reports each companion, Sideboard and Considering card %s leaves out",
    (target) => {
      expect(exportDeck(EVERY_ZONE, target, NO_EXPORT_CONTEXT).notices).toEqual(
        [COMPANION_LEFT_OUT, SIDEBOARD_LEFT_OUT, CONSIDERING_LEFT_OUT]
      );
    }
  );

  it("reports the Sideboard and Considering cards Arena leaves out, as Brawl has no sideboard", () => {
    expect(exportDeck(EVERY_ZONE, "arena", NO_EXPORT_CONTEXT).notices).toEqual([
      SIDEBOARD_LEFT_OUT,
      CONSIDERING_LEFT_OUT,
    ]);
  });

  it("reports the commanders MTGO writes into its main deck and the Considering cards it leaves out", () => {
    expect(exportDeck(EVERY_ZONE, "mtgo", NO_EXPORT_CONTEXT).notices).toEqual([
      {
        kind: "cardMoved",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      {
        kind: "cardMoved",
        cardName: "Vial Smasher the Fierce",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      CONSIDERING_LEFT_OUT,
    ]);
  });

  it("reports the commanders Cockatrice writes into its main deck and the Considering cards it leaves out, then each card it writes with no printing", () => {
    expect(
      exportDeck(EVERY_ZONE, "cockatrice", NO_EXPORT_CONTEXT).notices
    ).toEqual([
      {
        kind: "cardMoved",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      {
        kind: "cardMoved",
        cardName: "Vial Smasher the Fierce",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      CONSIDERING_LEFT_OUT,
      printingMissing("Sidar Kondo of Jamuraa"),
      printingMissing("Vial Smasher the Fierce"),
      printingMissing("Sol Ring"),
      printingMissing("Lurrus of the Dream-Den"),
      printingMissing("Negate", 3),
    ]);
  });

  it("reports each Sideboard and Considering card XMage leaves out, as its sideboard holds the command zone, then each card it writes without a printing", () => {
    expect(exportDeck(EVERY_ZONE, "xmage", NO_EXPORT_CONTEXT).notices).toEqual([
      SIDEBOARD_LEFT_OUT,
      CONSIDERING_LEFT_OUT,
      printingMissing("Sol Ring"),
      printingMissing("Sidar Kondo of Jamuraa"),
      printingMissing("Vial Smasher the Fierce"),
      printingMissing("Lurrus of the Dream-Den"),
    ]);
  });

  it("reports only the Considering cards Forge leaves out, as its file has a command zone and a sideboard", () => {
    expect(exportDeck(EVERY_ZONE, "forge", NO_EXPORT_CONTEXT).notices).toEqual([
      CONSIDERING_LEFT_OUT,
    ]);
  });

  it("reports the Sideboard and Considering cards the table text leaves out, then each card it writes without a printing", () => {
    expect(
      exportDeck(EVERY_ZONE, "tabletext", NO_EXPORT_CONTEXT).notices
    ).toEqual([
      SIDEBOARD_LEFT_OUT,
      CONSIDERING_LEFT_OUT,
      printingMissing("Sidar Kondo of Jamuraa"),
      printingMissing("Vial Smasher the Fierce"),
      printingMissing("Lurrus of the Dream-Den"),
      printingMissing("Sol Ring"),
    ]);
  });

  it("reports the companion Archidekt leaves out", () => {
    expect(
      exportDeck(EVERY_ZONE, "archidekt", NO_EXPORT_CONTEXT).notices
    ).toEqual([COMPANION_LEFT_OUT]);
  });

  it("reports nothing for a deck with only main-deck cards of a known, pictured printing", () => {
    // Teferi, Hero of Dominaria, DOM 207: on Arena and legal in Brawl
    // (https://scryfall.com/card/dom/207, read 2026-12-04).
    const teferiId = "5d10b752-d9cb-419d-a5c4-d4ee1acb655e";
    const mainOnly = aDeck({
      cards: [card("Teferi, Hero of Dominaria", { scryfallId: teferiId })],
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: teferiId,
        setCode: "dom",
        collectorNumber: "207",
        games: ["arena", "paper", "mtgo"],
        brawlLegal: true,
        pictures: [
          {
            imageUrl: `https://cards.scryfall.io/normal/front/5/d/${teferiId}.jpg`,
            artist: "Chris Rallis",
          },
        ],
      }),
    ]);

    expect(
      EXPORT_TARGETS.flatMap(
        (target) => exportDeck(mainOnly, target, context).notices
      )
    ).toEqual([]);
  });
});
