/**
 * Bulk Edit on the guest deck, which lives only in this browser.
 *
 * The real deck API client and store run here; no request may leave the page.
 */
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { renderWithIntl } from "@/test/render-with-intl";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { Deck, DeckCard } from "@/lib/deck/types";

const fetchInBatches = vi.hoisted(() => vi.fn());
const fetchPrintingsInBatches = vi.hoisted(() => vi.fn());
vi.mock(import("@/lib/deck/batch-fetch"), () => ({
  fetchInBatches,
  fetchPrintingsInBatches,
}));

import { BulkEditOpener } from "./testing/bulk-edit-opener";
import { useDeckStore } from "@/lib/deck/store";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  loadGuestDeck,
} from "@/lib/deck/guest-deck";

/** A card the guest already chose, with a note. */
function guestCard(
  id: string,
  name: string,
  extra: Partial<DeckCard> = {}
): DeckCard {
  return aDeckCard({
    id,
    scryfallId: `${id}-printing`,
    name,
    typeLine: "Artifact",
    category: "ramp",
    notes: null,
    ...extra,
  });
}

/** The default printing a Scryfall name lookup returns. */
function scryfallCard(name: string): ScryfallCard {
  return aScryfallCard({
    id: `${name.toLowerCase().replaceAll(/\W+/g, "-")}-default-printing`,
    name,
    type_line: "Artifact",
    legalities: { commander: "legal" },
  });
}

const network = vi.fn(async () => {
  throw new Error("the guest deck must not reach the server");
});

beforeEach(() => {
  vi.stubGlobal("fetch", network);
  fetchInBatches.mockImplementation(
    async (names: readonly { name: string }[]) =>
      names.map(({ name }) => scryfallCard(name))
  );
  const deck = {
    ...createGuestDeck(),
    cards: [
      guestCard("sol-ring", "Sol Ring", { notes: "always first" }),
      guestCard("signet", "Arcane Signet"),
    ],
    cardCount: 2,
  };
  useDeckStore.setState({
    decks: { [GUEST_DECK_ID]: deck },
    activeDeckId: GUEST_DECK_ID,
    undoStack: [],
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

it("applies a bulk edit to the guest deck in this browser", async () => {
  const deck = useDeckStore.getState().decks[GUEST_DECK_ID];
  if (!deck) throw new Error("guest deck missing");
  renderWithIntl(<BulkEditOpener deck={deck} />);
  fireEvent.click(screen.getByRole("button", { name: "Open bulk edit" }));
  const textarea = screen.getByRole<HTMLTextAreaElement>("textbox");
  const text = textarea.value;

  fireEvent.change(textarea, {
    target: {
      value: `${text.replace("1 Arcane Signet", "2 Arcane Signet")}\n\nSideboard\n1 Sol Ring`,
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(
    await screen.findByText(/Saved \d+ cards successfully/)
  ).toBeInTheDocument();
  expect(network).not.toHaveBeenCalled();
  const saved = loadGuestDeck();
  expect(saved?.cards).toEqual([
    expect.objectContaining({
      id: "sol-ring",
      scryfallId: "sol-ring-printing",
      notes: "always first",
      zone: "main",
    }),
    expect.objectContaining({ id: "signet", quantity: 2 }),
    expect.objectContaining({
      name: "Sol Ring",
      zone: "sideboard",
      scryfallId: "sol-ring-default-printing",
    }),
  ]);
});

it("changes a guest card's printing in place, and one undo brings it back", async () => {
  fetchPrintingsInBatches.mockResolvedValue([
    { ...scryfallCard("Sol Ring"), set: "c21", collector_number: "263" },
  ]);
  const textarea = openBulkEdit({
    cards: [guestCard("sol-ring", "Sol Ring", { notes: "always first" })],
  });

  saveText(textarea, "Deck\n1 Sol Ring (C21) 263");

  expect(
    await screen.findByText("Saved 1 card successfully.")
  ).toBeInTheDocument();
  const saved = { id: "sol-ring", notes: "always first" };
  expect(loadGuestDeck()?.cards).toEqual([
    expect.objectContaining({
      ...saved,
      scryfallId: "sol-ring-default-printing",
    }),
  ]);

  await useDeckStore.getState().undo();

  expect(loadGuestDeck()?.cards).toEqual([
    expect.objectContaining({ ...saved, scryfallId: "sol-ring-printing" }),
  ]);
  expect(network).not.toHaveBeenCalled();
});

it("swaps the guest deck's commander without touching its other cards", async () => {
  const start = useDeckStore.getState().decks[GUEST_DECK_ID];
  if (!start) throw new Error("guest deck missing");
  const deck = {
    ...start,
    commander: guestCard("atraxa", "Atraxa, Praetors' Voice", {
      category: "commander",
    }),
  };
  useDeckStore.setState({ decks: { [GUEST_DECK_ID]: deck } });
  renderWithIntl(<BulkEditOpener deck={deck} />);
  fireEvent.click(screen.getByRole("button", { name: "Open bulk edit" }));
  const textarea = screen.getByRole<HTMLTextAreaElement>("textbox");

  fireEvent.change(textarea, {
    target: {
      value: textarea.value.replace(
        "Atraxa, Praetors' Voice",
        "Breya, Etherium Shaper"
      ),
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(
    await screen.findByText(/Saved \d+ cards successfully/)
  ).toBeInTheDocument();
  const saved = loadGuestDeck();
  expect(saved?.commander).toMatchObject({
    name: "Breya, Etherium Shaper",
    category: "commander",
  });
  expect(saved?.cards.map((card) => card.id)).toEqual(["sol-ring", "signet"]);
});

/** Opens Bulk Edit on the guest deck with these fields, and returns its text box. */
function openBulkEdit(fields: Partial<Deck>): HTMLTextAreaElement {
  const deck: Deck = { ...createGuestDeck(), ...fields };
  useDeckStore.setState({ decks: { [GUEST_DECK_ID]: deck } });
  renderWithIntl(<BulkEditOpener deck={deck} />);
  fireEvent.click(screen.getByRole("button", { name: "Open bulk edit" }));
  return screen.getByRole<HTMLTextAreaElement>("textbox");
}

/** Types this text over the list and saves it. */
function saveText(textarea: HTMLTextAreaElement, value: string): void {
  fireEvent.change(textarea, { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
}

describe("a companion line the deck does not take", () => {
  const KARN = guestCard("karn", "Karn Liberated", { category: "commander" });

  beforeEach(() => {
    fetchInBatches.mockImplementation(
      async (names: readonly { name: string }[]) =>
        names.map(({ name }) => ({
          ...scryfallCard(name),
          keywords: name.startsWith("Lu") ? ["Companion"] : [],
        }))
    );
  });

  it.each([
    // Rule 906.13 (https://oathbreakermtg.org/rules/, read 2026-12-23).
    [
      "oathbreaker",
      "Lurrus of the Dream-Den",
      "Nothing was saved: Lurrus of the Dream-Den cannot be the companion, because no companion works in Oathbreaker (rule 906.13). You can list it under Deck.",
    ],
    [
      "brawl",
      "Lutri, the Spellchaser",
      "Nothing was saved: Lutri, the Spellchaser cannot be a companion in Brawl.",
    ],
    [
      "commander",
      "Sol Ring",
      "Nothing was saved: Sol Ring cannot be the companion, because it does not have Companion.",
    ],
  ] as const)(
    "is refused in a %s deck with its reason: %s",
    async (format, companion, message) => {
      const textarea = openBulkEdit({ format, commander: KARN });

      saveText(textarea, `${textarea.value}\nCompanion\n1 ${companion}`);

      expect(await screen.findByRole("alert")).toHaveTextContent(message);
    }
  );

  it("is refused without a commander, and says so", async () => {
    const textarea = openBulkEdit({ format: "commander" });

    saveText(textarea, "Companion\n1 Lurrus of the Dream-Den");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nothing was saved: Lurrus of the Dream-Den cannot be the companion of a list without a commander."
    );
  });
});

// CR 903.3: only the Commander variants have a commander.
describe("a Modern deck that kept its commander", () => {
  const RAGAVAN = guestCard("ragavan", "Ragavan, Nimble Pilferer", {
    category: "commander",
    notes: "the old commander",
  });

  beforeEach(() => {
    fetchInBatches.mockClear();
  });

  /** The guest deck as this browser saved it. */
  function savedDeck(): Deck | undefined {
    return useDeckStore.getState().decks[GUEST_DECK_ID];
  }

  it("lists it under Deck, and saves nothing when the text is left as it is", async () => {
    const textarea = openBulkEdit({
      format: "modern",
      commander: RAGAVAN,
      cards: [guestCard("signet", "Arcane Signet")],
    });
    expect(textarea).toHaveValue(
      "Deck\n1 Ragavan, Nimble Pilferer\n1 Arcane Signet"
    );
    const before = savedDeck();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText(/Saved \d+ cards successfully/)
    ).toBeInTheDocument();
    expect(savedDeck()).toBe(before);
    expect(fetchInBatches).not.toHaveBeenCalled();
  });

  it("keeps it, with its note, when a line is added right under it", async () => {
    const textarea = openBulkEdit({ format: "modern", commander: RAGAVAN });

    saveText(
      textarea,
      textarea.value.replace(
        "1 Ragavan, Nimble Pilferer",
        "1 Ragavan, Nimble Pilferer\n4 Goblin Guide"
      )
    );

    expect(
      await screen.findByText(/Saved \d+ cards successfully/)
    ).toBeInTheDocument();
    expect(savedDeck()?.commander).toMatchObject({
      name: "Ragavan, Nimble Pilferer",
      scryfallId: "ragavan-printing",
      notes: "the old commander",
    });
    expect(savedDeck()?.cards).toEqual([
      expect.objectContaining({ name: "Goblin Guide", quantity: 4 }),
    ]);
  });

  it("removes it when its line is deleted", async () => {
    const textarea = openBulkEdit({
      format: "modern",
      commander: RAGAVAN,
      cards: [guestCard("signet", "Arcane Signet")],
    });

    saveText(textarea, "Deck\n1 Arcane Signet");

    expect(
      await screen.findByText("Saved 1 card successfully.")
    ).toBeInTheDocument();
    expect(savedDeck()?.commander).toBeNull();
    expect(savedDeck()?.cards).toHaveLength(1);
  });
});
