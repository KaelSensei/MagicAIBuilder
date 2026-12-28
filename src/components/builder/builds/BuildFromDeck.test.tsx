/**
 * Creating a build from another deck in the list of builds (I-55 2.3): which decks are offered,
 * what the player reads once the build is made, and why none was.
 *
 * Sociable: the dialog and the clients; the build routes are the real handlers on the in-memory
 * build store, and the deck list the in-memory deck API's.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import {
  createBuild,
  listBuildCards,
  listBuilds,
} from "@/app/api/decks/[id]/builds/builds-handler";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import type { DeckFormat } from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BuildsDialog } from "./BuildsDialog";

const PLAYER_ID = "player-1";
const TABLE = "table";
const SHOP = "shop";
const MAIN = [newDeckCard("Forest", { quantity: 6 }), newDeckCard("Sol Ring")];

const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((card, index) => ({
    notes: null,
    ...card,
    id: `row-${index}`,
    deckId: TABLE,
  }));
const aDeck = (
  deckId: string,
  name: string,
  cards: readonly NewDeckCard[] = MAIN
) => ({
  userId: PLAYER_ID,
  deckId,
  name,
  format: "commander",
  cards: stored(cards),
});

const api = createInMemoryDeckApi();
let builds: InMemoryDeckBuilds;
const budget = async () => ({ allowed: true, retryAfterMs: 0 }) as const;
const ports = {
  get store() {
    return builds.store;
  },
  lookUpList: async () => {
    throw new Error("No list is pasted here");
  },
  printingsByRule: async () => new Map(),
  requireAuth: async () => ({
    session: {
      user: {
        id: PLAYER_ID,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        onboardingDone: true,
      },
    },
  }),
  writeBudget: budget,
  listBudget: budget,
};
const server = setupMsw(
  http.get<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, { params: Promise.resolve(params) })
  ),
  http.post<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    createBuild(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get<{ id: string }>(
    "/api/decks/:id/build-cards",
    ({ request, params }) =>
      listBuildCards(ports)(request, { params: Promise.resolve(params) })
  ),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ data: [], not_found: [] })
  ),
  ...deckApiHandlers(api)
);

const inList = (id: string, name: string, format: DeckFormat = "commander") =>
  api.seedDeck({ ...emptyApiDeck(id, name), format });

beforeEach(() => {
  api.reset();
  inList(TABLE, "Atraxa, table");
  builds = inMemoryDeckBuildStore(aDeck(TABLE, "Atraxa, table"));
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  window.history.replaceState(null, "", `/en/builder/${TABLE}`);
});

/** Opens the list of builds and asks for a build from another deck. */
async function startFromDeck(
  choice = "The cards of another of my decks",
  locale: TestLocale = "en"
) {
  const user = userEvent.setup();
  const onClose = vi.fn();
  renderWithProviders(
    <BuildsDialog deckId={TABLE} shownSlug={null} open onClose={onClose} />,
    { locale }
  );
  await user.click(await screen.findByRole("radio", { name: choice }));
  return { user, onClose };
}
const chooser = () =>
  screen.findByRole("combobox", { name: "Deck to start from" });
const create = () => screen.getByRole("button", { name: "Create the build" });

it("offers the player's other decks of the same format, and no other", async () => {
  inList(SHOP, "Atraxa, shop");
  inList("duel", "Atraxa, duel", "duel");
  await startFromDeck();

  const options = within(await chooser()).getAllByRole("option");
  expect(options.map((option) => option.textContent)).toEqual([
    "Choose a deck",
    "Atraxa, shop",
  ]);
});

it("creates the build, says that the other deck stays as it was, and opens it on a press", async () => {
  inList(SHOP, "Atraxa, shop");
  builds.addDeck(aDeck(SHOP, "Atraxa, shop", [newDeckCard("Mystic Remora")]));
  const { user, onClose } = await startFromDeck();
  await user.type(screen.getByLabelText("Name"), "Shop night");
  await user.selectOptions(await chooser(), "Atraxa, shop");
  await user.click(create());

  const told = await screen.findByText(
    /^The build “Shop night” is created\. “Atraxa, shop” has not changed: it stays in My Decks with its cards, its own builds, its saved versions, its playtests, its comments and its ratings\.$/
  );
  await waitFor(() => expect(told).toHaveFocus());
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.queryByText(/same cards/)).toBeNull();

  // The list above, read again, has the build and its own button too.
  const open = screen.getAllByRole("button", { name: "Open Shop night" });
  await user.click(open[open.length - 1]);
  expect(onClose).toHaveBeenCalled();
  expect(window.location.search).toBe("?build=shop-night");
});

it("says so when both decks have the same cards", async () => {
  inList(SHOP, "Atraxa, shop");
  builds.addDeck(aDeck(SHOP, "Atraxa, shop"));
  const { user } = await startFromDeck();
  await user.type(screen.getByLabelText("Name"), "Copy");
  await user.selectOptions(await chooser(), "Atraxa, shop");
  await user.click(create());

  expect(
    await screen.findByText(
      "Both decks have the same cards, so this build has no difference from the main build yet."
    )
  ).toBeVisible();
});

it("asks for a deck, and creates nothing without one", async () => {
  inList(SHOP, "Atraxa, shop");
  const { user } = await startFromDeck();
  await user.type(screen.getByLabelText("Name"), "Shop night");
  await chooser();
  await user.click(create());

  expect(screen.getByRole("alert")).toHaveTextContent(
    "Choose the deck to start from."
  );
  expect(await builds.store.decksWithBuilds(PLAYER_ID, [TABLE])).toHaveLength(
    0
  );
});

it("says when the deck chosen was deleted meanwhile", async () => {
  inList(SHOP, "Atraxa, shop");
  const { user } = await startFromDeck();
  await user.type(screen.getByLabelText("Name"), "Shop night");
  await user.selectOptions(await chooser(), "Atraxa, shop");
  await user.click(create());

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The site no longer finds this deck, so nothing was created. Choose another one."
  );
});

it.each([
  ["other-format", "duel", /now has another format/],
  ["too-many-changes", "commander", /151 differences .* at most 150/],
])("says why no build was made: %s", async (_reason, format, words) => {
  inList(SHOP, "Atraxa, shop");
  const extra = Array.from({ length: 149 }, (_, i) => newDeckCard(`Card ${i}`));
  builds.addDeck({ ...aDeck(SHOP, "Atraxa, shop", extra), format });
  const { user } = await startFromDeck();
  await user.type(screen.getByLabelText("Name"), "Shop night");
  await user.selectOptions(await chooser(), "Atraxa, shop");
  await user.click(create());

  expect(await screen.findByRole("alert")).toHaveTextContent(words);
});

it("says when there is no other deck to start from", async () => {
  inList("duel", "Atraxa, duel", "duel");
  await startFromDeck();

  expect(
    await screen.findByText("You have no other deck in this format.")
  ).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("offers to read the decks again when they could not be", async () => {
  inList(SHOP, "Atraxa, shop");
  server.use(
    http.get("/api/decks", () => HttpResponse.json({}, { status: 500 }), {
      once: true,
    })
  );
  const { user } = await startFromDeck();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your decks could not be loaded."
  );
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await chooser()).toBeVisible();
});

it("speaks French", async () => {
  inList(SHOP, "Atraxa, shop");
  await startFromDeck("Les cartes d’un autre de mes decks", "fr");

  expect(
    await screen.findByRole("combobox", { name: "Deck de départ" })
  ).toBeVisible();
});
