/**
 * Finding the decks kept twice from My Decks (I-55 2.4), and making one a build of the other.
 *
 * Sociable: the button, its dialog and the clients; the routes are the real handlers, the search on
 * decks in memory and the builds on the in-memory build store.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import {
  createBuild,
  listBuilds,
} from "@/app/api/decks/[id]/builds/builds-handler";
import { findNearDuplicatesRoute } from "@/app/api/decks/near-duplicates/near-duplicates-handler";
import {
  inMemoryComparedDecks,
  type InMemoryComparedDecks,
} from "@/lib/deck/builds/testing/in-memory-compared-decks";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { SimilarDecksButton, similarDecksCode } from "./SimilarDecksButton";

const PLAYER_ID = "player-1";
const ATRAXA = newDeckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const cards = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => newDeckCard(`${prefix} ${i}`));
const TABLE = [ATRAXA, ...cards("Shared", 10)];
const SHOP = [ATRAXA, ...cards("Shared", 9), ...cards("Shop", 1)];

const heldDeck = (
  deckId: string,
  name: string,
  rows: readonly NewDeckCard[]
) => ({
  userId: PLAYER_ID,
  deckId,
  name,
  format: "commander",
  cards: rows.map((row, index) => ({
    notes: null,
    ...row,
    id: `${deckId}-${index}`,
    deckId,
  })),
});

let compared: InMemoryComparedDecks;
/** The deck that keeps the build, and the other one beside it. */
let builds: InMemoryDeckBuilds;
let searches: number;

const budget = async () => ({ allowed: true, retryAfterMs: 0 }) as const;
const requireAuth = async () => ({
  session: {
    user: {
      id: PLAYER_ID,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      onboardingDone: true,
    },
  },
});
const ports = {
  get store() {
    return builds.store;
  },
  lookUpList: async () => {
    throw new Error("No list is pasted here");
  },
  printingsByRule: async () => new Map(),
  requireAuth,
  writeBudget: budget,
  listBudget: budget,
};
const server = setupMsw(
  http.get("/api/decks/near-duplicates", () => {
    searches++;
    return findNearDuplicatesRoute({
      decks: compared.decks,
      requireAuth,
      budget,
    })();
  }),
  http.get<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, { params: Promise.resolve(params) })
  ),
  http.post<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    createBuild(ports)(request, { params: Promise.resolve(params) })
  )
);

function haveDecks(
  ...decks: readonly (readonly [string, string, readonly NewDeckCard[]])[]
) {
  compared = inMemoryComparedDecks(
    decks.map(([id, name, rows]) => ({
      userId: PLAYER_ID,
      id,
      name,
      format: "commander",
      rows,
    }))
  );
}

beforeAll(() => similarDecksCode.load());
beforeEach(() => {
  searches = 0;
  haveDecks(["table", "Table", TABLE], ["shop", "Shop", SHOP]);
  // The player keeps the shop's list, the second of the pair.
  builds = inMemoryDeckBuildStore(heldDeck("shop", "Shop", SHOP));
  builds.addDeck(heldDeck("table", "Table", TABLE));
});

async function search(locale: TestLocale = "en", name = "Find similar decks") {
  const user = userEvent.setup();
  const onCreated = vi.fn();
  renderWithProviders(<SimilarDecksButton onCreated={onCreated} />, { locale });
  expect(searches).toBe(0);
  await user.click(screen.getByRole("button", { name }));
  return { user, onCreated, dialog: await screen.findByRole("dialog") };
}
const makeOne = { name: "Make one a build of the other: Table and Shop" };

it("looks for pairs once the player asks, and says how they are measured", async () => {
  const { dialog } = await search();

  expect(
    await within(dialog).findByText("1 pair of similar decks")
  ).toBeVisible();
  expect(searches).toBe(1);
  expect(
    within(dialog).getByRole("heading", { name: "Table and Shop" })
  ).toBeVisible();
  expect(
    within(dialog).getByText("90% in common: 9 of 10 cards")
  ).toBeVisible();
  expect(
    within(dialog).getByText(/at least 80% of the cards of their main decks/)
  ).toBeVisible();
});

it("makes a build in the deck the player chooses to keep", async () => {
  const { user, dialog, onCreated } = await search();
  const opener = await within(dialog).findByRole("button", makeOne);
  expect(opener).toHaveAttribute("aria-expanded", "false");
  await user.click(opener);

  const which = within(dialog).getByRole("group", {
    name: "Which deck keeps the build?",
  });
  expect(within(which).getByRole("radio", { name: "Table" })).toBeChecked();
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Shop");

  await user.click(within(which).getByRole("radio", { name: "Shop" }));
  expect(within(dialog).getByLabelText("Name")).toHaveValue("Table");
  expect(
    within(dialog).getByText(
      "“Shop” gets a build with the cards of “Table”. “Table” stays in My Decks as it is."
    )
  ).toBeVisible();
  const create = within(dialog).getByRole("button", {
    name: "Create the build",
  });
  await waitFor(() => expect(create).toHaveAttribute("aria-disabled", "false"));
  await user.click(create);

  expect(
    await within(dialog).findByText(
      /^The build “Table” is created\. “Table” has not changed/
    )
  ).toHaveFocus();
  expect(
    within(dialog).getByRole("link", { name: "Open the build in “Shop”" })
  ).toHaveAttribute("href", "/builder/shop?build=table");
  expect(within(dialog).queryByRole("button", { name: /delete/i })).toBeNull();
  expect(onCreated).toHaveBeenCalled();
  const [stored] = await builds.store.readWhole(PLAYER_ID, ["shop"]);
  expect(stored.builds[0].changes).toHaveLength(2);
});

it("keeps the name the player typed when they choose the other deck", async () => {
  const { user, dialog } = await search();
  await user.click(await within(dialog).findByRole("button", makeOne));
  const name = within(dialog).getByLabelText("Name");
  await user.clear(name);
  await user.type(name, "Friday");
  await user.click(within(dialog).getByRole("radio", { name: "Shop" }));

  expect(name).toHaveValue("Friday");
});

it("says why no build was made", async () => {
  const { mainFingerprint } = await (
    await fetch("/api/decks/shop/builds")
  ).json();
  await builds.store.create(
    { userId: PLAYER_ID, deckId: "shop" },
    {
      details: {
        name: "Table",
        description: null,
        targetBracket: null,
        manualBracket: null,
      },
      changes: [],
      mainFingerprint,
    }
  );
  const { user, dialog } = await search();
  await user.click(await within(dialog).findByRole("button", makeOne));
  await user.click(within(dialog).getByRole("radio", { name: "Shop" }));
  const create = within(dialog).getByRole("button", {
    name: "Create the build",
  });
  await waitFor(() => expect(create).toHaveAttribute("aria-disabled", "false"));
  await user.click(create);

  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "This deck already has a build with this name."
  );
});

it("creates nothing from a deck to keep that changed meanwhile, then does on a second press", async () => {
  const { user, dialog, onCreated } = await search();
  await user.click(await within(dialog).findByRole("button", makeOne));
  await user.click(within(dialog).getByRole("radio", { name: "Shop" }));
  const create = within(dialog).getByRole("button", {
    name: "Create the build",
  });
  await waitFor(() => expect(create).toHaveAttribute("aria-disabled", "false"));
  builds.setCards(heldDeck("shop", "Shop", SHOP.slice(0, -1)).cards);
  await user.click(create);

  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "The main build changed in the meantime, so nothing was created."
  );
  expect(onCreated).toHaveBeenCalled();
  await waitFor(() => expect(create).toHaveAttribute("aria-disabled", "false"));
  await user.click(create);
  expect(
    await within(dialog).findByText(/^The build “Table” is created\./)
  ).toBeVisible();
});

it("says when the deck to keep cannot be read, and reads it again", async () => {
  server.use(
    http.get("/api/decks/shop/builds", () =>
      HttpResponse.json({}, { status: 500 })
    )
  );
  const { user, dialog } = await search();
  await user.click(await within(dialog).findByRole("button", makeOne));
  await user.click(within(dialog).getByRole("radio", { name: "Shop" }));

  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "“Shop” could not be read"
  );
  server.resetHandlers();
  await user.click(within(dialog).getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(within(dialog).queryByRole("alert")).toBeNull());
});

it("says when no deck is similar to another", async () => {
  haveDecks(["table", "Table", TABLE]);
  const { dialog } = await search();

  expect(
    await within(dialog).findByText("None of your decks are similar.")
  ).toBeVisible();
});

it("says when only the closest pairs are listed", async () => {
  haveDecks(
    ...Array.from({ length: 11 }, (_, i) => [`d${i}`, `D${i}`, TABLE] as const)
  );
  const { dialog } = await search();

  expect(
    await within(dialog).findByText("55 pairs of similar decks")
  ).toBeVisible();
  expect(
    within(dialog).getByText("The 50 closest pairs are listed.")
  ).toBeVisible();
});

it("says when the player has more decks than were compared", async () => {
  haveDecks(
    ...Array.from({ length: 501 }, (_, i) => [`d${i}`, `D${i}`, []] as const)
  );
  const { dialog } = await search();

  expect(
    await within(dialog).findByText(/only the 500 you edited last/)
  ).toBeVisible();
});

it.each([
  [
    500,
    "Your decks could not be compared. Check your connection and try again.",
  ],
  [429, "Too many requests in a short time. Wait a minute, then try again."],
  [401, "You are signed out. Sign in again, then try once more."],
])(
  "says why the search failed (%i), and searches again",
  async (status, words) => {
    server.use(
      http.get(
        "/api/decks/near-duplicates",
        () => HttpResponse.json({}, { status }),
        { once: true }
      )
    );
    const { user, dialog } = await search();

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(words);
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));
    expect(
      await within(dialog).findByText("1 pair of similar decks")
    ).toBeVisible();
  }
);

it("speaks French", async () => {
  const { dialog } = await search("fr", "Chercher les decks similaires");

  expect(
    await within(dialog).findByText("1 paire de decks similaires")
  ).toBeVisible();
  expect(dialog).toHaveAccessibleName("Decks similaires");
});
