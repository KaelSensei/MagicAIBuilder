/**
 * The collection page's order, filter and pages (I-06: "know which cards they
 * own and what they cost"): the player finds the most valuable cards, the
 * foils or the cards without a price, in a collection of any size, while the
 * figures and the exports keep covering all of it.
 *
 * Sociable at the HTTP boundary: the real page, collection store, browser
 * storage and catalogs. MSW serves the collection; a request no handler serves
 * fails the test.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COLLECTION_PAGE_SIZE } from "@/lib/collection/collection-view";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { aCollectionCard } from "@/test/builders/collection";
import { setupMsw } from "@/test/msw";
import { noPanelDismissed } from "@/test/no-panel-dismissed";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { CollectionPageClient } from "./CollectionPageClient";

const PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

function owned(
  name: string,
  overrides: Partial<CollectionCard> = {}
): CollectionCard {
  return aCollectionCard({ id: name, scryfallId: name, name, ...overrides });
}

// Ten Opts are worth $5, the Vault $4, the foil Ring $3; no price for the Token.
const FOUR_CARDS = [
  owned("Opt", { quantity: 10, price: 0.5 }),
  owned("Ring", { price: 3, foil: true }),
  owned("Token", { price: null }),
  owned("Vault", { price: 4 }),
];

const server = setupMsw(noPanelDismissed);

function thePlayerOwns(rows: readonly CollectionCard[]): void {
  server.use(http.get("/api/collection", () => HttpResponse.json(rows)));
}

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

const sortSelect = () => screen.getByRole("combobox", { name: "Sort by" });
const showSelect = () => screen.getByRole("combobox", { name: "Show" });
const searchField = () =>
  screen.getByRole("textbox", { name: "Search your collection…" });

beforeEach(() => {
  localStorage.clear();
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
});

afterEach(restoreBrowserStorage);

describe("the images of the grid", () => {
  it("load at once for the first row, a phone's two cards first, and as the player reaches them for the others", async () => {
    thePlayerOwns(
      Array.from({ length: 10 }, (_, index) =>
        owned(`Card ${index}`, {
          imageUri: `https://cards.scryfall.io/grid/front/d/0/${index}.webp`,
        })
      )
    );
    const { user } = await openCollection();
    await user.click(screen.getByRole("button", { name: "Grid view" }));

    const images = screen.getAllByRole("img", { name: /^Card \d$/ });
    expect(
      images.map((image) => [
        image.getAttribute("loading"),
        image.getAttribute("fetchpriority"),
      ])
    ).toEqual([
      ...Array.from({ length: 2 }, () => ["eager", "high"]),
      ...Array.from({ length: 6 }, () => ["eager", null]),
      ...Array.from({ length: 2 }, () => ["lazy", null]),
    ]);
  });
});

describe("the order of the collection", () => {
  it("puts the most valuable cards first, all copies counted, and unknown prices last", async () => {
    thePlayerOwns(FOUR_CARDS);
    const { user } = await openCollection();
    expect(listed()).toEqual(["Opt", "Ring", "Token", "Vault"]);

    await user.selectOptions(
      sortSelect(),
      "Value of all copies, highest first"
    );

    expect(listed()).toEqual(["Opt", "Vault", "Ring", "Token"]);
  });

  it("orders by the price of one copy, and shows that price on a row of several", async () => {
    thePlayerOwns(FOUR_CARDS);
    const { user } = await openCollection();
    expect(screen.queryByText("$0.50 each")).not.toBeInTheDocument();

    await user.selectOptions(sortSelect(), "Price of one copy, highest first");

    expect(listed()).toEqual(["Vault", "Ring", "Opt", "Token"]);
    expect(screen.getByText("$0.50 each")).toBeVisible();
    // The Value column already says the price of a single copy.
    expect(screen.queryByText("$4.00 each")).not.toBeInTheDocument();
  });

  it("shows in the grid the figure the cards are ordered by", async () => {
    thePlayerOwns(FOUR_CARDS);
    const { user } = await openCollection();
    await user.click(screen.getByRole("button", { name: "Grid view" }));
    expect(screen.queryByText("$5.00")).not.toBeInTheDocument();

    await user.selectOptions(
      sortSelect(),
      "Value of all copies, highest first"
    );
    expect(screen.getByText("$5.00")).toBeVisible();

    await user.selectOptions(sortSelect(), "Price of one copy, highest first");
    expect(screen.getByText("$4.00 each")).toBeVisible();
  });

  it("keeps a card in its place while its copies are edited", async () => {
    thePlayerOwns(FOUR_CARDS);
    server.use(
      http.patch("/api/collection/Vault", () =>
        HttpResponse.json({
          merged: false,
          card: owned("Vault", { price: 4, quantity: 2 }),
        })
      )
    );
    const { user } = await openCollection();
    await user.selectOptions(
      sortSelect(),
      "Value of all copies, highest first"
    );

    // Two Vaults are worth $8, more than the ten Opts above them.
    await user.click(
      screen.getByRole("button", { name: "Increase Vault quantity" })
    );
    await waitFor(() =>
      expect(useCollectionStore.getState().isSyncing).toBe(false)
    );

    expect(screen.getByText("$8.00")).toBeVisible();
    expect(listed()).toEqual(["Opt", "Vault", "Ring", "Token"]);
  });

  it("gives a card added since its own place", async () => {
    thePlayerOwns(FOUR_CARDS);
    server.use(
      http.post("/api/collection", () =>
        HttpResponse.json(owned("Plains", { price: 0.1 }))
      )
    );
    await openCollection();

    await useCollectionStore
      .getState()
      .addToCollection({ scryfallId: "Plains", name: "Plains" });

    await waitFor(() =>
      expect(listed()).toEqual(["Opt", "Plains", "Ring", "Token", "Vault"])
    );
  });
});

describe("the filter of the collection", () => {
  it("shows the foils, or the cards without a price, and the figures still cover every card", async () => {
    thePlayerOwns(FOUR_CARDS);
    const { user } = await openCollection();

    await user.selectOptions(showSelect(), "Foil");
    expect(listed()).toEqual(["Ring"]);
    expect(screen.getByText("1 card")).toBeInTheDocument();

    await user.selectOptions(showSelect(), "Without a price");
    expect(listed()).toEqual(["Token"]);
    expect(screen.getByText("Total Value").parentElement).toHaveTextContent(
      "$12.00"
    );
  });

  it("copies the whole collection by name, whatever the filter and the order", async () => {
    thePlayerOwns(FOUR_CARDS);
    const { user } = await openCollection();
    await user.selectOptions(showSelect(), "Foil");
    await user.selectOptions(sortSelect(), "Name, Z to A");

    await user.click(screen.getByRole("button", { name: "Copy" }));

    expect(await navigator.clipboard.readText()).toBe(
      "10× Opt\n1× Ring [Foil]\n1× Token\n1× Vault"
    );
  });

  it("offers every card again when nothing matches", async () => {
    thePlayerOwns(FOUR_CARDS);
    const { user } = await openCollection();
    await user.selectOptions(showSelect(), "Foil");
    await user.type(searchField(), "Opt");
    expect(listed()).toEqual([]);
    expect(
      screen.getByText("No cards match your search and filter.")
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Show all cards" }));

    expect(listed()).toHaveLength(4);
    expect(searchField()).toHaveValue("");
    expect(showSelect()).toHaveDisplayValue("All cards");
  });
});

describe("the layout and the order, on the next visit", () => {
  it("come back, and the filter does not", async () => {
    thePlayerOwns(FOUR_CARDS);
    const { user, unmount } = await openCollection();
    await user.click(screen.getByRole("button", { name: "Grid view" }));
    await user.selectOptions(sortSelect(), "Name, Z to A");
    await user.selectOptions(showSelect(), "Foil");
    unmount();

    await openCollection();

    expect(screen.getByRole("button", { name: "Grid view" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(listed()).toEqual(["Vault", "Token", "Ring", "Opt"]);
  });

  it("fall back to the list by name when what is stored is unknown", async () => {
    localStorage.setItem("mab-collection-layout", "stacks");
    localStorage.setItem("mab-collection-sort", "set:asc");
    thePlayerOwns(FOUR_CARDS);

    await openCollection();

    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(sortSelect()).toHaveDisplayValue("Name, A to Z");
  });

  it("still apply for this visit when the browser blocks its storage", async () => {
    blockBrowserStorage();
    thePlayerOwns(FOUR_CARDS);
    const { user } = await openCollection();

    await user.selectOptions(sortSelect(), "Name, Z to A");

    expect(listed()).toEqual(["Vault", "Token", "Ring", "Opt"]);
  });
});

describe("a collection of several pages", () => {
  const TOTAL = 2 * COLLECTION_PAGE_SIZE + 1;
  /** Named so that the order by name is the order of the numbers. */
  const cardNumber = (position: number) =>
    `Card ${String(position).padStart(3, "0")}`;
  const MANY = Array.from({ length: TOTAL }, (_, index) =>
    owned(cardNumber(index + 1))
  );
  const pagers = () =>
    screen.getAllByRole("navigation", { name: "Pages of your collection" });
  const above = () => within(pagers()[0] ?? document.body);
  const below = () => within(pagers()[1] ?? document.body);

  it("draws one page of cards, says which, and turns to the next", async () => {
    thePlayerOwns(MANY);
    const { user } = await openCollection();
    expect(listed()).toHaveLength(COLLECTION_PAGE_SIZE);
    expect(screen.getByText("Cards 1 to 120 of 241")).toBeInTheDocument();

    const next = above().getByRole("button", { name: "Next page" });
    await user.click(next);

    expect(listed()[0]).toBe(cardNumber(COLLECTION_PAGE_SIZE + 1));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Cards 121 to 240 of 241"
    );
    expect(next).toHaveFocus();
  });

  it("goes to any page from the list, and keeps the focus at the last one", async () => {
    thePlayerOwns(MANY);
    const { user } = await openCollection();

    await user.selectOptions(
      above().getByRole("combobox", { name: "Page" }),
      "3"
    );
    expect(listed()).toEqual([cardNumber(TOTAL)]);

    const next = above().getByRole("button", { name: "Next page" });
    expect(next).toHaveAttribute("aria-disabled", "true");
    await user.click(next);
    expect(listed()).toEqual([cardNumber(TOTAL)]);
    expect(next).toHaveFocus();
  });

  it("takes the reader back above the cards from the pages under them", async () => {
    thePlayerOwns(MANY);
    const { user } = await openCollection();

    await user.click(below().getByRole("button", { name: "Next page" }));

    expect(screen.getByText("Cards 121 to 240 of 241")).toHaveFocus();
  });

  it("opens a new search on its first page, without pages when one holds it all", async () => {
    thePlayerOwns(MANY);
    const { user } = await openCollection();
    await user.click(above().getByRole("button", { name: "Next page" }));

    await user.type(searchField(), "Card 00");

    await waitFor(() => expect(listed()).toHaveLength(9));
    expect(listed()[0]).toBe("Card 001");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("shows the page before once the last card of the last page is removed", async () => {
    thePlayerOwns(MANY);
    server.use(
      http.delete("/api/collection/:id", () =>
        HttpResponse.json({ deleted: true })
      )
    );
    const { user } = await openCollection();
    await user.selectOptions(
      above().getByRole("combobox", { name: "Page" }),
      "3"
    );

    await user.click(
      screen.getByRole("button", {
        name: `Remove ${cardNumber(TOTAL)} from collection`,
      })
    );

    await waitFor(() =>
      expect(screen.getByText("Cards 121 to 240 of 240")).toBeInTheDocument()
    );
  });
});

it("words its controls in French", async () => {
  thePlayerOwns(FOUR_CARDS);
  await openCollection("fr");

  expect(
    screen.getByRole("combobox", { name: "Trier par" })
  ).toHaveDisplayValue("Nom, de A à Z");
  expect(screen.getByRole("combobox", { name: "Afficher" })).toHaveDisplayValue(
    "Toutes les cartes"
  );
  expect(screen.getByText("4 cartes")).toBeInTheDocument();
});
