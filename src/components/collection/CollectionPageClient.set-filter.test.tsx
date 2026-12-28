/**
 * The collection page narrowed to one set (I-06): the player picks it among the
 * sets they own cards of, by name or by code.
 *
 * Sociable at the HTTP boundary: the real page, dialog, collection store,
 * browser storage and catalogs. MSW serves the collection and stands for
 * Scryfall, which knows each printing's set; a request no handler serves fails
 * the test.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import { resetScryfallQueue } from "@/lib/scryfall/request-queue";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noPanelDismissed } from "@/test/no-panel-dismissed";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { CollectionPageClient } from "./CollectionPageClient";

const PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

const printingId = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

function owned(
  name: string,
  number: number,
  overrides: Partial<CollectionCard> = {}
): CollectionCard {
  return aCollectionCard({
    id: name,
    scryfallId: printingId(number),
    name,
    ...overrides,
  });
}

const FOUR_CARDS = [
  owned("Counterspell", 1, { quantity: 3, price: 1 }),
  owned("Murktide Regent", 2, { price: 9, foil: true }),
  owned("Opt", 3, { quantity: 2 }),
  owned("Lost Card", 4),
];

const SCRYFALL = [
  aScryfallCard({
    id: printingId(1),
    set: "mh2",
    set_name: "Modern Horizons 2",
  }),
  aScryfallCard({
    id: printingId(2),
    set: "mh2",
    set_name: "Modern Horizons 2",
  }),
  aScryfallCard({ id: printingId(3), set: "dom", set_name: "Dominaria" }),
  aScryfallCard({
    id: printingId(5),
    set: "mh2",
    set_name: "Modern Horizons 2",
  }),
];

const lookup = z.object({
  identifiers: z.array(z.object({ id: z.string() })),
});

const server = setupMsw(noPanelDismissed);
/** The printings asked of Scryfall, one list a request. */
let asked: string[][] = [];

function thePlayerOwns(rows: readonly CollectionCard[]): void {
  server.use(http.get("/api/collection", () => HttpResponse.json(rows)));
}

/**
 * @param heldFrom - the number of requests answered at once; the next ones wait
 * @param released - what they wait for
 */
function scryfallAnswers(
  heldFrom = Infinity,
  released: Promise<void> = Promise.resolve()
): void {
  server.use(
    http.post(
      "https://api.scryfall.com/cards/collection",
      async ({ request }) => {
        const { identifiers } = lookup.parse(await request.json());
        const ids = identifiers.map(({ id }) => id);
        asked.push(ids);
        if (asked.length > heldFrom) await released;
        const data = SCRYFALL.filter((card) => ids.includes(card.id));
        return HttpResponse.json({ object: "list", not_found: [], data });
      }
    )
  );
}

function scryfallIsDown(): void {
  server.use(
    http.post(
      "https://api.scryfall.com/cards/collection",
      () => new HttpResponse(null, { status: 500 })
    )
  );
}

beforeEach(() => {
  localStorage.clear();
  asked = [];
  resetScryfallQueue();
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  thePlayerOwns(FOUR_CARDS);
  scryfallAnswers();
});

/** The page once it lists its cards. */
async function openCollection(locale: TestLocale = "en") {
  const user = userEvent.setup();
  const page = renderWithProviders(<CollectionPageClient />, {
    session: PLAYER,
    locale,
  });
  await screen.findAllByRole("spinbutton");
  return { user, ...page };
}

const setButton = (name = "All sets") =>
  screen.getByRole("button", { name: `Set: ${name}` });

/** The page with the list of its sets open. */
async function openSets() {
  const page = await openCollection();
  await page.user.click(setButton());
  await screen.findByRole("textbox", { name: "Set name or code" });
  return {
    ...page,
    dialog: screen.getByRole("dialog", { name: "Show one set" }),
  };
}

async function chooseHorizons() {
  const page = await openSets();
  await page.user.click(
    screen.getByRole("button", { name: /^Modern Horizons 2/ })
  );
  return page;
}

/** The cards listed, in order, read from their quantity fields. */
function listed(): readonly string[] {
  return screen
    .queryAllByRole("spinbutton")
    .map((field) =>
      (field.getAttribute("aria-label") ?? "").replace(
        "Quantity owned for ",
        ""
      )
    );
}

describe("the sets of the collection", () => {
  it("are listed by name, with their code and copies, and say how many copies have no known set", async () => {
    const { dialog } = await openSets();

    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Dominaria DOM2 copies", "Modern Horizons 2 MH24 copies"]);
    expect(within(dialog).getByText("1 copy has no known set.")).toBeVisible();
  });

  it("are asked for only once the player opens the list", async () => {
    await openCollection();
    expect(asked).toEqual([]);
  });

  it("are found by name or by code", async () => {
    const { user, dialog } = await openSets();
    const field = within(dialog).getByRole("textbox");

    await user.type(field, "mh2");
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(1);
    expect(within(dialog).getByText("Modern Horizons 2")).toBeVisible();

    await user.clear(field);
    await user.type(field, "zendikar");
    expect(within(dialog).queryAllByRole("listitem")).toEqual([]);
    expect(within(dialog).getByRole("status")).toHaveTextContent(
      "No set matches your search."
    );
  });

  it("are remembered by this browser, so the next visit asks only for new cards", async () => {
    const { unmount } = await openSets();
    unmount();
    thePlayerOwns([...FOUR_CARDS.slice(0, 3), owned("Ragavan", 5)]);

    await openSets();

    expect(asked).toEqual([
      [printingId(1), printingId(3), printingId(4), printingId(2)],
      [printingId(5)],
    ]);
  });

  it("show how far a large collection is read, and go on from there when the list is opened again", async () => {
    const many = Array.from({ length: 80 }, (_, index) =>
      owned(`Card ${index}`, index + 100)
    );
    thePlayerOwns(many);
    // The second request waits, so the count is still on screen on a slow machine.
    let release = () => {};
    scryfallAnswers(
      1,
      new Promise((resolve) => {
        release = resolve;
      })
    );
    const { user } = await openCollection();
    await user.click(setButton());

    expect(
      await screen.findByRole("progressbar", { name: "75 of 80 cards checked" })
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Close" }));
    release();
    await user.click(setButton());

    expect(
      await screen.findByText("None of your cards has a known set.")
    ).toBeVisible();
    expect(asked[0]).toHaveLength(75);
    expect(asked.slice(1).flat()).not.toContain(printingId(100));
  });

  it("say when they could not be read, and are read on Try again", async () => {
    scryfallIsDown();
    const { user } = await openCollection();
    await user.click(setButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The sets of 7 copies could not be read."
    );

    scryfallAnswers();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("button", { name: /^Dominaria/ })
    ).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("one set chosen", () => {
  it("shows its cards alone, names it on the control, and gives the focus back to it", async () => {
    await chooseHorizons();

    expect(listed()).toEqual(["Counterspell", "Murktide Regent"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(setButton("Modern Horizons 2 (MH2)")).toHaveFocus()
    );
  });

  it("combines with the search, the other filter and the order", async () => {
    const { user } = await chooseHorizons();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Sort by" }),
      "Price of one copy, highest first"
    );
    expect(listed()).toEqual(["Murktide Regent", "Counterspell"]);

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Show" }),
      "Non-foil"
    );
    expect(listed()).toEqual(["Counterspell"]);
  });

  it("is removed by its own button, which hands the focus to the control", async () => {
    const { user } = await chooseHorizons();

    await user.click(screen.getByRole("button", { name: "Show every set" }));

    expect(listed()).toHaveLength(4);
    expect(setButton()).toHaveFocus();
    expect(
      screen.queryByRole("button", { name: "Show every set" })
    ).not.toBeInTheDocument();
  });

  it("is removed with the search and the filter by Show all cards", async () => {
    const { user } = await chooseHorizons();
    await user.type(
      screen.getByRole("textbox", { name: "Search your collection…" }),
      "Opt"
    );
    await user.click(
      await screen.findByRole("button", { name: "Show all cards" })
    );

    expect(listed()).toHaveLength(4);
    expect(setButton()).toBeVisible();
  });

  it("takes in a card of that set added since", async () => {
    server.use(
      http.post("/api/collection", () => HttpResponse.json(owned("Ragavan", 5)))
    );
    await chooseHorizons();

    await useCollectionStore
      .getState()
      .addToCollection({ scryfallId: printingId(5), name: "Ragavan" });

    await waitFor(() =>
      expect(listed()).toEqual(["Counterspell", "Murktide Regent", "Ragavan"])
    );
  });

  it("starts afresh on the next visit, as the other filter does", async () => {
    const { unmount } = await chooseHorizons();
    unmount();

    await openCollection();

    expect(listed()).toHaveLength(4);
    expect(setButton()).toBeVisible();
  });
});

it("words the filter in French", async () => {
  const { user } = await openCollection("fr");
  await user.click(
    screen.getByRole("button", { name: "Extension : Toutes les extensions" })
  );

  expect(
    await screen.findByRole("textbox", { name: "Nom ou code de l’extension" })
  ).toBeVisible();
  expect(
    screen.getByRole("dialog", { name: "Afficher une extension" })
  ).toBeVisible();
});
