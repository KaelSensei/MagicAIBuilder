/**
 * The cards the deck store refuses in the command zone (I-42 requirement 3.3): Duel Commander bans
 * some "as commander only", and they "cannot be commanders but may be in the 99" (rule 304.2,
 * https://www.duelcommander.org/rules/duelcommander_comprehensiverules/, read 2026-12-24).
 *
 * The refusal is browser feedback: one warning toast, no request, the zone as it was. The server
 * never refuses a write for it and reports it in the deck's verdict instead (ADR 0009).
 *
 * Sociable: the real store and deck client run; the fake deck API answers in memory.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { THRASIOS, TYMNA } from "@/lib/deck/fixtures/partner-cards";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { installFakeDeckClient } from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";

const deckApi = installFakeDeckClient();
const toastAdd = recordToasts();

const DECK_ID = "deck-1";
const LUMRA_NAME = "Lumra, Bellow of the Woods";

const LUMRA = aScryfallCard({
  id: "lumra",
  name: LUMRA_NAME,
  type_line: "Legendary Creature — Elemental Bear",
  legalities: { commander: "legal", duel: "restricted" },
});
const LUMRA_ROW: DeckCard = aDeckCard({
  id: "row-lumra",
  name: LUMRA_NAME,
  typeLine: "Legendary Creature — Elemental Bear",
});
const TALRAND: DeckCard = aDeckCard({
  id: "row-talrand",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
  category: "commander",
});
const TYMNA_ROW: DeckCard = aDeckCard({ id: "row-tymna", ...TYMNA });

const REFUSAL = [
  "warning",
  `${LUMRA_NAME} is banned as a commander in Duel Commander. You can play it in the main deck.`,
];

function openDeck(
  deck: Partial<Deck>,
  notAsCommanderNames: ReadonlySet<string> = new Set()
): void {
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID, format: "duel", ...deck }) },
    activeDeckId: DECK_ID,
    isSyncing: false,
    gameChangerNames: new Set(),
    bannedNames: new Set(),
    notAsCommanderNames,
  });
}

const deckNow = (): Deck | undefined => useDeckStore.getState().decks[DECK_ID];

beforeEach(() => {
  toastAdd.mockClear();
});

describe("a card banned as commander only", () => {
  it("does not replace the commander of a duel deck, and the player reads why", async () => {
    openDeck({ commander: TALRAND });

    await useDeckStore.getState().setCommander(LUMRA);

    expect(deckNow()?.commander?.name).toBe(TALRAND.name);
    expect(deckApi.changeCommandZone).not.toHaveBeenCalled();
    expect(recordedToasts(toastAdd)).toEqual([REFUSAL]);
  });

  it("does not join a duel deck's commander as its partner", async () => {
    openDeck({ commander: TYMNA_ROW, pairingType: "partner" });

    await useDeckStore.getState().setPartner({
      ...LUMRA,
      oracle_text: THRASIOS.oracleText,
      keywords: ["Partner"],
    });

    expect(deckNow()?.partner).toBeNull();
    expect(deckApi.changeCommandZone).not.toHaveBeenCalled();
    expect(recordedToasts(toastAdd)).toEqual([REFUSAL]);
  });

  // A row of the deck carries no legality, so the list the builder reads tells.
  it("stays in the deck list when the player promotes it", async () => {
    openDeck({ commander: TALRAND, cards: [LUMRA_ROW] }, new Set([LUMRA_NAME]));

    await useDeckStore.getState().promoteToCommander(LUMRA_ROW.id);

    expect(deckNow()?.commander?.name).toBe(TALRAND.name);
    expect(deckNow()?.cards).toEqual([LUMRA_ROW]);
    expect(deckApi.changeCommandZone).not.toHaveBeenCalled();
    expect(recordedToasts(toastAdd)).toEqual([REFUSAL]);
  });

  it("still leads a Commander deck, even while another format's list is held", async () => {
    openDeck(
      { format: "commander", commander: TALRAND, cards: [LUMRA_ROW] },
      new Set([LUMRA_NAME])
    );

    await useDeckStore.getState().promoteToCommander(LUMRA_ROW.id);

    expect(deckNow()?.commander?.name).toBe(LUMRA_NAME);
  });

  it("does not stop another commander from leading a duel deck", async () => {
    openDeck({ commander: null }, new Set([LUMRA_NAME]));

    await useDeckStore.getState().setCommander({
      ...LUMRA,
      id: "talrand",
      name: TALRAND.name,
      legalities: { duel: "legal" },
    });

    expect(deckNow()?.commander?.name).toBe(TALRAND.name);
    expect(recordedToasts(toastAdd)).toEqual([]);
  });
});
