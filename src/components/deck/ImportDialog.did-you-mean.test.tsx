/**
 * A pasted line Scryfall finds no card for (I-10, "Did you mean X?"): the preview offers the card
 * Scryfall's fuzzy match names, and one press on a line takes it or gives it back.
 *
 * Scryfall and the deck API are replaced at the HTTP boundary by MSW (ADR 0005), the deck API by
 * the shared in-memory fake. The dialog, the parser, the lookup, the request queue and the deck
 * store are the real ones.
 */
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import { EMPTY_SEARCH_RESPONSE, type ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { aTextFile } from "@/test/builders/text-file";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import type { TestLocale } from "@/test/intl-catalogs";
import { setupMsw } from "@/test/msw";
import { noSavedPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders } from "@/test/render";
import { ImportDialog } from "./ImportDialog";

/** A printing whose id is its set and number. */
function aPrinting(
  name: string,
  set: string,
  number: string,
  details: Partial<ScryfallCard> = {}
): ScryfallCard {
  return aScryfallCard({
    id: `${set}-${number}`,
    name,
    set,
    collector_number: number,
    ...details,
  });
}

/** What Scryfall knows; the first printing of a name is the one a name finds. */
const CATALOG: readonly ScryfallCard[] = [
  aPrinting("Sol Ring", "msc", "210"),
  aPrinting("Sol Ring", "c21", "263"),
  aPrinting("Arcane Signet", "eld", "331"),
  aPrinting("Lightning Bolt", "m11", "149"),
  aPrinting("Talrand, Sky Summoner", "m13", "72", {
    type_line: "Legendary Creature — Merfolk Wizard",
  }),
];

/** Scryfall's French printing: `name` stays English on every printing. */
const FRENCH_SOL_RING = aPrinting("Sol Ring", "trc", "499", {
  lang: "fr",
  printed_name: "Anneau solaire",
});

const OATHSWORN_GIANT = aPrinting("Oathsworn Giant", "ori", "29", {
  lang: "pt",
  printed_name: "Soldado Jurado",
});

/** The card Scryfall's fuzzy match gives a misspelt name; any other name is unknown or ambiguous. */
const CLOSE_NAMES = new Map<string, ScryfallCard | undefined>([
  ["Sol Rinng", CATALOG[0]],
  // The live answer to "Sol Rng" on 2026-12-23, a card nobody could mean; the next is made up.
  ["Sol Rng", OATHSWORN_GIANT],
  ["Arcne Sgnt", OATHSWORN_GIANT],
  ["Soll Ring", CATALOG[0]],
  ["Aneau solaire", FRENCH_SOL_RING],
  ["Arcane Signnet", CATALOG[2]],
  ["Lightnig Bolt", CATALOG[3]],
  ["Lightning Bollt", CATALOG[3]],
  ["Talrend, Sky Summoner", CATALOG[4]],
]);

const COLLECTION_REQUEST = z.object({
  identifiers: z.array(
    z.object({
      name: z.string().optional(),
      set: z.string().optional(),
      collector_number: z.string().optional(),
    })
  ),
});

/** The names asked of Scryfall's fuzzy match, in order. */
let asked: string[] = [];

/** Scryfall's `/cards/named`: 404 for an unknown name and for an ambiguous one. */
function namedAnswer(url: string): Response {
  const params = new URL(url).searchParams;
  const fuzzy = params.get("fuzzy");
  if (fuzzy !== null) asked.push(fuzzy);
  const card =
    fuzzy === null
      ? CATALOG.find(({ name }) => name === params.get("exact"))
      : CLOSE_NAMES.get(fuzzy);
  return card
    ? HttpResponse.json(card)
    : HttpResponse.json(
        { object: "error", code: "not_found", status: 404, details: "" },
        { status: 404 }
      );
}

const api = createInMemoryDeckApi();
const server = setupMsw(
  noSavedPrintingRule,
  ...deckApiHandlers(api),
  http.get("*/cards/named", ({ request }) => namedAnswer(request.url)),
  // No name here is printed on a French card: that reading has its own suite.
  http.get("*/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  http.get("*/cards/autocomplete", ({ request }) => {
    const start = new URL(request.url).searchParams.get("q") ?? "";
    const data = [...new Set(CATALOG.map(({ name }) => name))].filter((name) =>
      name.startsWith(start)
    );
    return HttpResponse.json({
      object: "catalog",
      total_values: data.length,
      data,
    });
  }),
  http.post("*/cards/collection", async ({ request }) => {
    const { identifiers } = COLLECTION_REQUEST.parse(await request.json());
    const data = identifiers.flatMap(
      ({ name, set, collector_number }) =>
        CATALOG.find((card) =>
          name === undefined
            ? card.set === set && card.collector_number === collector_number
            : card.name === name
        ) ?? []
    );
    return HttpResponse.json({ object: "list", not_found: [], data });
  })
);

/** Makes `/cards/named` wait for the returned release before it answers. */
function holdFuzzyAnswers(): () => void {
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get("*/cards/named", async ({ request }) => {
      const answer = namedAnswer(request.url);
      await released;
      return answer;
    })
  );
  return release;
}

/** Lets every request already in the queue settle. */
async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

const BUTTONS: Readonly<
  Record<TestLocale, { preview: string; confirm: string }>
> = {
  en: { preview: "Preview decklist", confirm: "Import this preview" },
  fr: { preview: "Prévisualiser la liste", confirm: "Importer cet aperçu" },
};

/** Hosts the dialog as the builder does: closing it unmounts nothing. */
function DialogHost() {
  const [open, setOpen] = useState(true);
  return <ImportDialog open={open} onOpenChange={setOpen} />;
}

function openDeck(deck: Partial<Deck> = {}): void {
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ id: "deck-1", cards: [], ...deck }) },
    activeDeckId: "deck-1",
    undoStack: [],
  });
}

function paste(decklist: string): void {
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: decklist },
  });
}

/** Pastes `decklist` and waits for its preview; returns the Import button. */
async function preview(
  decklist: string,
  locale: TestLocale = "en"
): Promise<HTMLElement> {
  renderWithProviders(<DialogHost />, { locale });
  paste(decklist);
  fireEvent.click(
    screen.getByRole("button", { name: BUTTONS[locale].preview })
  );
  return screen.findByRole("button", { name: BUTTONS[locale].confirm });
}

/** Confirms the preview and waits for the import to end. */
async function confirmImport(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: BUTTONS.en.confirm }));
  expect(await screen.findByText(/Successfully imported/)).toBeInTheDocument();
}

/** The offers on screen, by the card each one names. */
function offers(card: string): Promise<HTMLElement[]> {
  return screen.findAllByRole("button", { name: new RegExp(`^${card}, `) });
}

async function offer(card: string): Promise<HTMLElement> {
  const [first] = await offers(card);
  return first;
}

/** The open deck's rows, as `"<quantity> <printing> [<zone>]"`. */
function rowsHeld(): string[] {
  const deck = useDeckStore.getState().getActiveDeck();
  return (deck?.cards ?? []).map(
    (card) => `${card.quantity} ${card.scryfallId} [${card.zone}]`
  );
}

beforeEach(() => {
  asked = [];
  api.reset();
  openDeck();
});

afterEach(() => vi.restoreAllMocks());

describe("ImportDialog: a card offered for a line not found", () => {
  it("shows the text typed and the card, and leaves the line out until the offer is pressed", async () => {
    await preview("1 Arcane Signet\n1 Sol Rinng");

    const row = (await offer("Sol Ring")).closest("li");
    expect(row).toHaveTextContent("1 × Sol Rinng");
    expect(row).toHaveTextContent("Main");
    expect(await offer("Sol Ring")).toHaveAttribute("aria-pressed", "false");
    await confirmImport();

    expect(rowsHeld()).toEqual(["1 eld-331 [main]"]);
    expect(screen.getByRole("alert")).toHaveTextContent("Sol Rinng");
  });

  it("imports the card taken with the copies and the zone of its line, and counts it in the preview", async () => {
    openDeck({ format: "modern" });
    await preview("1 Arcane Signet\n\nSideboard\n3 Lightnig Bolt");
    expect(
      screen.getByText("Main 1 · Sideboard 0 · Maybeboard 0")
    ).toBeInTheDocument();

    fireEvent.click(await offer("Lightning Bolt"));

    expect(await offer("Lightning Bolt")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(
      screen.getByText("Main 1 · Sideboard 3 · Maybeboard 0")
    ).toBeInTheDocument();
    expect(screen.getByText("3 × Lightning Bolt")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await confirmImport();
    expect(rowsHeld()).toEqual(["1 eld-331 [main]", "3 m11-149 [sideboard]"]);
  });

  it("gives the line back at a second press", async () => {
    await preview("1 Arcane Signet\n1 Sol Rinng");
    fireEvent.click(await offer("Sol Ring"));
    fireEvent.click(await offer("Sol Ring"));

    expect(await offer("Sol Ring")).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByText("Main 1 · Sideboard 0 · Maybeboard 0")
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Sol Rinng");
    await confirmImport();
    expect(rowsHeld()).toEqual(["1 eld-331 [main]"]);
  });

  it("lets a list whose only card was misspelt be imported once its offer is taken", async () => {
    const confirm = await preview("1 Sol Rinng");
    expect(confirm).toBeDisabled();

    fireEvent.click(await offer("Sol Ring"));

    expect(confirm).toBeEnabled();
    await confirmImport();
    expect(rowsHeld()).toEqual(["1 msc-210 [main]"]);
  });

  it("seats a misspelt commander once its offer is taken", async () => {
    await preview("Commander\n1 Talrend, Sky Summoner\n\nDeck\n1 Sol Ring");

    const talrand = await offer("Talrand, Sky Summoner");
    expect(talrand.closest("li")).toHaveTextContent("Commander");
    fireEvent.click(talrand);

    expect(
      screen.getByText("Commanders: Talrand, Sky Summoner")
    ).toBeInTheDocument();
    await confirmImport();
    expect(useDeckStore.getState().getActiveDeck()?.commander).toMatchObject({
      scryfallId: "m13-72",
    });
  });

  it("takes one line at a time when two are misspelt the same way", async () => {
    await preview("1 Sol Rinng\nSideboard\n1 Sol Rinng");
    const [main, sideboard] = await offers("Sol Ring");

    fireEvent.click(sideboard);

    expect(main).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByText("Main 0 · Sideboard 1 · Maybeboard 0")
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Sol Rinng");
    expect(asked).toEqual(["Sol Rinng"]);
  });

  it("imports the printing a name finds when the close name is one in another language", async () => {
    await preview("1 Arcane Signet\n1 Aneau solaire");
    fireEvent.click(await offer("Sol Ring"));
    await confirmImport();

    expect(rowsHeld()).toEqual(["1 eld-331 [main]", "1 msc-210 [main]"]);
  });
});

describe("ImportDialog: a misspelt line that names its printing", () => {
  it("keeps the printing when it is one of the card's", async () => {
    await preview("1 Sol Rinng (C21) 263");
    const solRing = await offer("Sol Ring");
    expect(solRing.closest("li")).toHaveTextContent("Sol Rinng (C21) 263");
    expect(solRing).not.toHaveAccessibleDescription();

    fireEvent.click(solRing);
    await confirmImport();

    expect(rowsHeld()).toEqual(["1 c21-263 [main]"]);
    expect(screen.queryByText(/Printing not found/)).not.toBeInTheDocument();
  });

  it("says which printing is used when it is not", async () => {
    await preview("1 Sol Rinng (ELD) 331");
    const solRing = await offer("Sol Ring");

    expect(solRing).toHaveAccessibleDescription(
      "Sol Ring has no such printing: (MSC) 210 is used, unless you own another one or the deck already holds the card."
    );
    fireEvent.click(solRing);
    await confirmImport();

    expect(rowsHeld()).toEqual(["1 msc-210 [main]"]);
    expect(screen.getByText("Sol Ring (ELD) 331")).toBeInTheDocument();
  });

  // The command zone takes the card found, whatever printing the player owns.
  it("says it without a condition for a commander, in French", async () => {
    await preview("Commander\n1 Talrend, Sky Summoner (ELD) 331", "fr");

    expect(await offer("Talrand, Sky Summoner")).toHaveAccessibleDescription(
      "Talrand, Sky Summoner n’a pas cette édition : (M13) 72 est utilisée."
    );
  });
});

describe("ImportDialog: two lines that mean the same card", () => {
  it("fill one row", async () => {
    openDeck({ format: "modern" });
    await preview("1 Lightning Bolt\n2 Lightnig Bolt\n1 Lightning Bollt");
    await waitFor(async () =>
      expect(await offers("Lightning Bolt")).toHaveLength(2)
    );
    for (const bolt of await offers("Lightning Bolt")) fireEvent.click(bolt);

    expect(
      screen.getByText("Cards on several lines: Lightning Bolt. Copies for the same zone are added together.")
    ).toBeInTheDocument();
    await confirmImport();

    expect(rowsHeld()).toEqual(["4 m11-149 [main]"]);
  });

  // CR 903.5b: a Commander deck holds one copy of each card but basic lands.
  it("are refused like any second copy when the deck already holds the card", async () => {
    openDeck({ cards: [aDeckCard({ name: "Sol Ring" })] });
    await preview("1 Arcane Signet\n1 Sol Rinng");
    fireEvent.click(await offer("Sol Ring"));
    await confirmImport();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sol Ring: already at its copy limit for Commander"
    );
  });
});

describe("ImportDialog: asking Scryfall for close names", () => {
  it("offers nothing for a name that is unknown or ambiguous", async () => {
    await preview("1 Arcane Signet\n1 Bolt");
    await settle();

    expect(asked).toEqual(["Bolt"]);
    expect(screen.queryByText(/Did you mean/)).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Cards not found in Scryfall (1):Bolt"
    );
  });

  // "Sol Rng" answers Oathsworn Giant, by its Portuguese name.
  it("offers no card far from the text typed, but the one it is close to when there is one", async () => {
    await preview("1 Sol Rng\n1 Arcne Sgnt");

    expect(await offer("Sol Ring")).toBeInTheDocument();
    await waitFor(() => expect(asked).toEqual(["Sol Rng", "Arcne Sgnt"]));
    await settle();
    expect(
      screen.getAllByRole("button", { name: /, in place of / })
    ).toHaveLength(1);
  });

  it("asks for the first dozen lines only", async () => {
    const lines = Array.from({ length: 14 }, (_, line) => `1 Typo ${line + 1}`);
    await preview(["1 Arcane Signet", ...lines].join("\n"));
    await waitFor(() => expect(asked).toHaveLength(12));
    await settle();

    expect(asked).toHaveLength(12);
    expect(asked.at(-1)).toBe("Typo 12");
  });

  it("stops when the dialog closes", async () => {
    const release = holdFuzzyAnswers();
    await preview("1 Sol Rinng\n1 Arcane Signnet");
    await waitFor(() => expect(asked).toEqual(["Sol Rinng"]));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    release();
    await settle();

    expect(asked).toEqual(["Sol Rinng"]);
  });

  it("stops when the text changes, and offers nothing for the old one", async () => {
    const release = holdFuzzyAnswers();
    await preview("1 Sol Rinng\n1 Arcane Signnet");
    await waitFor(() => expect(asked).toEqual(["Sol Rinng"]));

    paste("1 Arcane Signet");
    release();
    await settle();

    expect(asked).toEqual(["Sol Rinng"]);
    expect(screen.queryByText(/Did you mean/)).not.toBeInTheDocument();
  });

  it("never holds the import back, and stops asking once it starts", async () => {
    const release = holdFuzzyAnswers();
    const confirm = await preview("1 Arcane Signet\n1 Sol Rinng\n1 Soll Ring");
    await waitFor(() => expect(asked).toEqual(["Sol Rinng"]));

    expect(confirm).toBeEnabled();
    await confirmImport();
    release();
    await settle();

    expect(rowsHeld()).toEqual(["1 eld-331 [main]"]);
    expect(asked).toEqual(["Sol Rinng"]);
    expect(screen.queryByText(/Did you mean/)).not.toBeInTheDocument();
  });

  it("goes on when a file chosen meanwhile is refused, which leaves the preview as it was", async () => {
    const release = holdFuzzyAnswers();
    await preview("1 Sol Rinng\n1 Arcane Signnet");
    await waitFor(() => expect(asked).toEqual(["Sol Rinng"]));

    fireEvent.change(screen.getByLabelText("Decklist files"), {
      target: { files: [aTextFile("deck.pdf", "%PDF")] },
    });
    expect(
      await screen.findByText(/deck\.pdf is not a \.txt/)
    ).toBeInTheDocument();
    release();

    expect(await offer("Arcane Signet")).toBeEnabled();
  });

  it("stops at a failure, logs it once, and leaves the preview as it was", async () => {
    const logged = vi
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    server.use(
      http.get("*/cards/named", ({ request }) => {
        namedAnswer(request.url);
        return HttpResponse.json({ details: "down" }, { status: 503 });
      })
    );
    const confirm = await preview("1 Arcane Signet\n1 Sol Rinng\n1 Soll Ring");
    await settle();

    expect(asked).toEqual(["Sol Rinng"]);
    expect(logged).toHaveBeenCalledOnce();
    expect(confirm).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Cards not found in Scryfall (2):"
    );
  });

  it("offers nothing more once the import has ended", async () => {
    await preview("1 Arcane Signet\n1 Sol Rinng");
    await offer("Sol Ring");
    await confirmImport();

    expect(screen.queryByText(/Did you mean/)).not.toBeInTheDocument();
  });
});

describe("ImportDialog: the offers for a screen reader and a finger", () => {
  it("names each offer with its card, its line, its copies and its zone, in French", async () => {
    openDeck({ format: "modern" });
    await preview("1 Arcane Signet\nSideboard\n2 Lightnig Bolt", "fr");

    const bolt = await offer("Lightning Bolt");
    expect(bolt).toHaveAccessibleName(
      "Lightning Bolt, à la place de « Lightnig Bolt », 2 exemplaires, Réserve"
    );
    expect(bolt).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    expect(
      screen.getByText(/^Vouliez-vous dire l’une de ces cartes/)
    ).toBeInTheDocument();
  });

  it("announces the offers once, when the last answer is in", async () => {
    const release = holdFuzzyAnswers();
    await preview("1 Sol Rinng\n1 Arcane Signnet\n1 Bolt");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.queryByText(/A card is suggested/)).not.toBeInTheDocument();

    release();

    const news = await dialog.findByText(
      "A card is suggested for 2 lines not found."
    );
    expect(news).toHaveAttribute("aria-live", "polite");
    fireEvent.click(await offer("Sol Ring"));
    expect(news).toHaveTextContent(
      "A card is suggested for 2 lines not found."
    );
  });
});
