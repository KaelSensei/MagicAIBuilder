/**
 * The shape of an export target's versioned fixtures, `<target>/v1` and
 * `<target>/layouts-v1`, and the deck each kind exports (I-50 requirement 1.4).
 *
 * Deck interchange, test data. A fixture freezes one input deck and the exact
 * result its target gives for it, content byte for byte. A fixture is never
 * edited once a person has verified it: a change of output is a new version.
 * Each fixture stays unverified (`verifiedImport: null`) until a person
 * imports its content into the target's client and records the client
 * version and the date there. Importing a `layouts-v1` fixture is how an
 * unverified name rule gets verified (requirement 2.5).
 *
 * @module deck/exports/fixtures/export-fixture
 */
import {
  exportContextOf,
  type ExportContext,
  type ExportResult,
  type ExportTarget,
} from "@/lib/deck/export";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

/** A person's record of a successful import of a fixture's content. */
export interface VerifiedImport {
  /** The client and its version, e.g. "TappedOut web, 2026-11-20 build". */
  readonly client: string;
  /** The import date, `YYYY-MM-DD`. */
  readonly date: string;
}

/**
 * One target's frozen export contract: `v1` for {@link EXPORT_DECK_V1},
 * `layouts-v1` for {@link EXPORT_LAYOUT_DECK_V1}.
 */
export interface ExportFixture {
  readonly version: `${ExportTarget}/v1` | `${ExportTarget}/layouts-v1`;
  readonly target: ExportTarget;
  /** `null` while unverified: no person has recorded a successful import. */
  readonly verifiedImport: VerifiedImport | null;
  readonly input: Deck;
  readonly expected: ExportResult;
}

/**
 * A `layouts-v1` fixture: its input deck stores no layout, so the export
 * context it is exported with is part of the frozen input.
 */
export interface LayoutExportFixture extends ExportFixture {
  readonly context: ExportContext;
}

function card(
  name: string,
  overrides: Partial<DeckCard> & Pick<DeckCard, "category">
): DeckCard {
  return aDeckCard({ id: name, name, ...overrides });
}

/**
 * The `v1` input deck, with something in every zone an exporter treats
 * differently: two partnered commanders, a companion, a card note on two
 * lines, a split card, a name with XML-special quotes, a quantity above 9, a
 * sideboard card and a Considering card. The accented, punctuated deck name
 * pins the download file name.
 */
export const EXPORT_DECK_V1: Deck = aDeck({
  name: "Lim-Dûl's Vault",
  commander: card("Sidar Kondo of Jamuraa", { category: "commander" }),
  partner: card("Vial Smasher the Fierce", { category: "commander" }),
  pairingType: "partner",
  companion: card("Lurrus of the Dream-Den", { category: "companion" }),
  cards: [
    card("Sol Ring", { category: "ramp", notes: "Turn-one play\nKeep it" }),
    card("Fire // Ice", { category: "instant" }),
    card('Kongming, "Sleeping Dragon"', { category: "creature" }),
    card("Plains", { category: "land", quantity: 10 }),
    card("Negate", { category: "instant", quantity: 2, zone: "sideboard" }),
    card("Counterspell", { category: "instant", zone: "maybeboard" }),
  ],
});

/**
 * One printing of each layout a name rule maps (I-50 requirement 2.5): its
 * Scryfall id and the `layout` Scryfall gives it. Read on Scryfall on
 * 2026-12-04, from `POST https://api.scryfall.com/cards/collection` by name:
 * https://scryfall.com/card/khm/168, https://scryfall.com/card/dmr/215,
 * https://scryfall.com/card/clb/781, https://scryfall.com/card/chk/153,
 * https://scryfall.com/card/inr/60 and https://scryfall.com/card/inr/14.
 */
const LAYOUT_PRINTINGS = {
  esika: { id: "f6cd7465-9dd0-473c-ac5e-dd9e2f22f5f6", layout: "modal_dfc" },
  fireIce: { id: "18303862-4726-4136-814f-157aa7006579", layout: "split" },
  bonecrusher: {
    id: "b5b71cd2-de35-451f-b16e-2e3936169407",
    layout: "adventure",
  },
  akki: { id: "6ee6cd34-c117-4d7e-97d1-8f8464bfaac8", layout: "flip" },
  delver: { id: "6904ea20-e504-47da-95a0-08739fdde260", layout: "transform" },
  bruna: { id: "6fccdb60-5fce-4a6e-a709-b986f9a4b653", layout: "meld" },
} as const;

/**
 * The `layouts-v1` input deck: one card of each layout a name rule maps
 * (I-50 requirement 2.5), each under Scryfall's full name and its printing's
 * Scryfall id, and without a `layout`, as a deck loaded from the server
 * holds it. The modal double-faced card is the commander, so the command-zone
 * lines go through the name rule too; the other five sit in the main deck,
 * which every target writes. Scryfall names a meld card by its own face alone.
 */
export const EXPORT_LAYOUT_DECK_V1: Deck = aDeck({
  name: "Every Layout",
  commander: card("Esika, God of the Tree // The Prismatic Bridge", {
    category: "commander",
    scryfallId: LAYOUT_PRINTINGS.esika.id,
  }),
  cards: [
    card("Fire // Ice", {
      category: "instant",
      scryfallId: LAYOUT_PRINTINGS.fireIce.id,
    }),
    card("Bonecrusher Giant // Stomp", {
      category: "creature",
      scryfallId: LAYOUT_PRINTINGS.bonecrusher.id,
    }),
    card("Akki Lavarunner // Tok-Tok, Volcano Born", {
      category: "creature",
      scryfallId: LAYOUT_PRINTINGS.akki.id,
    }),
    card("Delver of Secrets // Insectile Aberration", {
      category: "creature",
      scryfallId: LAYOUT_PRINTINGS.delver.id,
    }),
    card("Bruna, the Fading Light", {
      category: "creature",
      scryfallId: LAYOUT_PRINTINGS.bruna.id,
    }),
  ],
});

/**
 * The export context of {@link EXPORT_LAYOUT_DECK_V1}: the layout of each of
 * its printings, as `GET /api/cards/platform` answers it.
 */
export const EXPORT_LAYOUT_CONTEXT_V1: ExportContext = exportContextOf(
  Object.values(LAYOUT_PRINTINGS).map(({ id, layout }) =>
    aCardPlatformInfo({ scryfallId: id, layout })
  )
);
