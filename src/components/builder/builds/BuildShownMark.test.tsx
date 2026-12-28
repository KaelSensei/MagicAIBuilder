/**
 * Showing a build with its deck, in the list of builds (I-55 9.1).
 *
 * Sociable: the dialog and its client. The build routes are the real handlers on the in-memory
 * build store.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import {
  editBuild,
  listBuildCards,
  listBuilds,
} from "@/app/api/decks/[id]/builds/builds-handler";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { BuildsDialog } from "./BuildsDialog";

const DECK = { userId: "player-1", deckId: "atraxa" };
const BUILD_ROUTE = "/api/decks/:id/builds/:buildId";
const NAME = "Show with the deck: Table B2";

let builds: InMemoryDeckBuilds;
const ports = {
  get store() {
    return builds.store;
  },
  requireAuth: async () => ({
    session: {
      user: {
        id: DECK.userId,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        onboardingDone: true,
      },
    },
  }),
  lookUpList: async () => {
    throw new Error("No list is pasted here");
  },
  printingsByRule: async () => new Map(),
  writeBudget: async () => ({ allowed: true, retryAfterMs: 0 }) as const,
  forgetSharePage: async () => undefined,
};
type Ids = { id: string; buildId: string };
const server = setupMsw(
  http.get<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get<{ id: string }>(
    "/api/decks/:id/build-cards",
    ({ request, params }) =>
      listBuildCards(ports)(request, { params: Promise.resolve(params) })
  ),
  http.patch<Ids>(BUILD_ROUTE, ({ request, params }) =>
    editBuild(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get("/api/collection/commitments", () =>
    HttpResponse.json({ printings: [] })
  ),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ data: [], not_found: [] })
  )
);

beforeEach(async () => {
  builds = inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    cards: [],
  });
  for (const name of ["Table B2", "Budget"]) {
    await builds.store.create(DECK, {
      details: {
        name,
        description: null,
        targetBracket: null,
        manualBracket: null,
      },
      changes: [],
      mainFingerprint: mainFingerprint([]),
    });
  }
});

const openDialog = async () => {
  renderWithProviders(
    <BuildsDialog
      deckId={DECK.deckId}
      shownSlug={null}
      open
      onClose={() => undefined}
    />
  );
  return screen.findByRole("checkbox", { name: NAME });
};
const shown = () => builds.store.shownBuilds(DECK.userId, [DECK.deckId]);

describe("showing a build with its deck", () => {
  it("is the player's own choice, once they were told who will see it", async () => {
    const box = await openDialog();
    expect(box).not.toBeChecked();
    expect(box).toHaveAccessibleDescription(
      /only you see it.*visitors of the deck’s public page.*share link.*while the deck is private/i
    );
    expect(await shown()).toEqual([]);

    await userEvent.click(box);

    expect(box).toBeChecked();
    await waitFor(async () => expect(await shown()).toHaveLength(1));
    expect(
      await screen.findByText(/address on the deck’s page: \?build=table-b2/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Show with the deck: Budget" })
    ).not.toBeChecked();
  });

  it("is undone by one press", async () => {
    const box = await openDialog();
    await userEvent.click(box);
    await screen.findByText(/\?build=table-b2/);

    await userEvent.click(box);

    await waitFor(async () => expect(await shown()).toEqual([]));
    await waitFor(() =>
      expect(screen.queryByText(/\?build=/)).not.toBeInTheDocument()
    );
    expect(box).not.toBeChecked();
  });

  it("goes back to what is stored, and says so, when it is not saved", async () => {
    server.use(
      http.patch(BUILD_ROUTE, () => new HttpResponse(null, { status: 500 }))
    );
    const box = await openDialog();

    await userEvent.click(box);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This was not saved. Check your connection and try again."
    );
    expect(box).not.toBeChecked();
  });
});
