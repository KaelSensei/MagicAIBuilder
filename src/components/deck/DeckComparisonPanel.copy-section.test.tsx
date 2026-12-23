/**
 * I-08, US-08-14-02: each section of the deck comparison ("only in first",
 * "only in second", the shared cards) copies its rows as text, so a player can
 * take the list elsewhere without copying it by hand.
 *
 * Sociable: the real panel, comparison and catalogs. The decks come in through
 * the panel's own `loadDeck` port; the browser's clipboard is the only double.
 */
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckComparisonPanel } from "./DeckComparisonPanel";

const COUNTERSPELL = aDeckCard({
  id: "counter",
  name: "Counterspell",
  price: 1,
});
const NINE_ISLANDS = aDeckCard({ id: "island", name: "Island", quantity: 9 });

const COMPARE = { en: "Compare decks", fr: "Comparer les decks" } as const;

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
});

afterEach(() => vi.unstubAllGlobals());

/** Compares two decks holding these rows and waits for the result. */
async function compareDecks(
  first: readonly DeckCard[],
  second: readonly DeckCard[],
  locale: TestLocale = "en"
): Promise<void> {
  const decksById = new Map([
    ["deck-a", first],
    ["deck-b", second],
  ]);
  renderWithProviders(
    <DeckComparisonPanel
      decks={[
        { id: "deck-a", name: "Control" },
        { id: "deck-b", name: "Midrange" },
      ]}
      loadDeck={async (id) => ({ cards: decksById.get(id) ?? [] })}
    />,
    { locale }
  );
  fireEvent.click(screen.getByRole("button", { name: COMPARE[locale] }));
  await screen.findByText(/shared card|cartes? communes?/);
}

describe("DeckComparisonPanel, copying a section", () => {
  it("copies the quantity and the name of each card only in the first deck, and nothing else", async () => {
    await compareDecks([NINE_ISLANDS, COUNTERSPELL], []);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy the cards only in the first deck",
      })
    );

    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      "1 Counterspell\n9 Island"
    );
  });

  it("copies the cards only in the second deck from their own section", async () => {
    await compareDecks([COUNTERSPELL], [NINE_ISLANDS]);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy the cards only in the second deck",
      })
    );

    expect(writeText).toHaveBeenCalledExactlyOnceWith("9 Island");
  });

  it("copies, of the shared cards, the copies both decks hold", async () => {
    await compareDecks(
      [NINE_ISLANDS, COUNTERSPELL],
      [{ ...NINE_ISLANDS, quantity: 4 }, COUNTERSPELL]
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Copy the cards in both decks" })
    );

    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      "1 Counterspell\n4 Island"
    );
  });

  it("copies only the cards the colour filter leaves on screen", async () => {
    const island = { ...NINE_ISLANDS, colorIdentity: ["U"] };
    const plains = aDeckCard({
      id: "plains",
      name: "Plains",
      colorIdentity: ["W"],
      quantity: 2,
    });
    await compareDecks(
      [island, plains, { ...COUNTERSPELL, colorIdentity: ["U"] }],
      [island, plains]
    );
    fireEvent.click(screen.getByRole("button", { name: "White" }));

    fireEvent.click(
      screen.getByRole("button", { name: "Copy the cards in both decks" })
    );

    expect(writeText).toHaveBeenCalledExactlyOnceWith("2 Plains");
    expect(screen.getByText("1 shared card")).toBeDefined();
    expect(
      screen.queryByRole("button", {
        name: "Copy the cards only in the first deck",
      })
    ).toBeNull();
  });

  it("offers no copy for a section without a card", async () => {
    await compareDecks([COUNTERSPELL], []);

    expect(
      screen
        .getAllByRole("button", { name: /^Copy/ })
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual(["Copy the cards only in the first deck"]);
  });

  it("says the section is copied once the clipboard has it", async () => {
    await compareDecks([COUNTERSPELL], [NINE_ISLANDS]);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy the cards only in the first deck",
      })
    );

    expect(
      await screen.findByRole("button", { name: "Copied!" })
    ).toBeDefined();
    expect(
      screen.getByRole("button", {
        name: "Copy the cards only in the second deck",
      })
    ).toBeDefined();
  });

  it("does not say copied when the browser refuses the clipboard", async () => {
    writeText.mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    await compareDecks([COUNTERSPELL], []);

    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", {
          name: "Copy the cards only in the first deck",
        })
      )
    );

    expect(writeText).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Copied!" })).toBeNull();
  });

  it("names each section in French", async () => {
    await compareDecks(
      [COUNTERSPELL, NINE_ISLANDS],
      [NINE_ISLANDS, aDeckCard({ id: "sol-ring", name: "Sol Ring" })],
      "fr"
    );

    expect(
      screen
        .getAllByRole("button", { name: /^Copier/ })
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "Copier les cartes présentes uniquement dans le premier deck",
      "Copier les cartes présentes uniquement dans le second deck",
      "Copier les cartes communes aux deux decks",
    ]);
  });

  // The shared cards show as a count, so there is no list on screen to select.
  it("offers the text to copy by hand, in French, when the browser refuses the shared cards", async () => {
    writeText.mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    await compareDecks(
      [NINE_ISLANDS, COUNTERSPELL],
      [NINE_ISLANDS, COUNTERSPELL],
      "fr"
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Copier les cartes communes aux deux decks",
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de copier. Sélectionnez le texte et copiez-le vous-même."
    );
    expect(screen.getByRole("textbox", { name: "Texte à copier" })).toHaveValue(
      "1 Counterspell\n9 Island"
    );
  });

  it("takes the refusal and its text away once a later copy works", async () => {
    writeText.mockRejectedValueOnce(
      new DOMException("denied", "NotAllowedError")
    );
    await compareDecks([COUNTERSPELL], []);
    const copy = screen.getByRole("button", {
      name: "Copy the cards only in the first deck",
    });
    fireEvent.click(copy);
    await screen.findByRole("alert");

    fireEvent.click(copy);

    expect(
      await screen.findByRole("button", { name: "Copied!" })
    ).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Text to copy" })).toBeNull();
  });
});
