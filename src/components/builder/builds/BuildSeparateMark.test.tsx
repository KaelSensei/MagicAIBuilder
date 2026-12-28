/**
 * The mark of a build assembled separately, in the list of builds (I-55 8.2).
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
import { useCopyCommitmentStore } from "@/lib/collection/copy-commitment-store";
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
const NAME = "Assembled separately: Paper";

let builds: InMemoryDeckBuilds;
let indexReads: number;

const budget = async () => ({ allowed: true, retryAfterMs: 0 }) as const;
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
  writeBudget: budget,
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
  http.get("/api/collection/commitments", () => {
    indexReads += 1;
    return HttpResponse.json({ printings: [] });
  }),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ data: [], not_found: [] })
  )
);

beforeEach(async () => {
  indexReads = 0;
  builds = inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    cards: [],
  });
  for (const name of ["Paper", "Budget"]) {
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
const marked = () => builds.store.separateBuilds(DECK.userId, [DECK.deckId]);

describe("a build assembled separately", () => {
  it("is marked by one press, whose effect on the copies is told, and the counts are read again", async () => {
    await useCopyCommitmentStore.getState().load();
    const box = await openDialog();
    expect(box).not.toBeChecked();
    expect(box).toHaveAccessibleDescription(
      /its copies are added to the deck’s/i
    );

    await userEvent.click(box);

    expect(box).toBeChecked();
    await waitFor(async () => expect(await marked()).toHaveLength(1));
    await waitFor(() => expect(indexReads).toBe(2));
    expect(
      screen.getByRole("checkbox", { name: "Assembled separately: Budget" })
    ).not.toBeChecked();
  });

  it("shows a mark already stored, and takes it off", async () => {
    const [whole] = await builds.store.readWhole(DECK.userId, [DECK.deckId]);
    const [{ summary }] = whole.builds;
    await builds.store.edit(
      { ...DECK, buildId: summary.id },
      { assembledSeparately: true }
    );
    const box = await openDialog();
    expect(box).toBeChecked();

    await userEvent.click(box);

    expect(box).not.toBeChecked();
    await waitFor(async () => expect(await marked()).toEqual([]));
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
