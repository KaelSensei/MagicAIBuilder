/**
 * Playtesting a saved version of the deck (I-07, US-07-14-02): the game deals
 * the version's cards, names the version on screen, files the run under that
 * snapshot and sends no write to the deck. MSW serves the two routes the
 * journey may reach; any other request, a deck write included, fails the test.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlaytestStore } from "@/lib/playtest/store";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
// Loaded with the file, so the slot's own dynamic import answers at once.
import "./SavedVersionPlaytest";
import { SavedVersionPlaytestSlot } from "./SavedVersionPlaytestSlot";

const DECK_ID = "deck-1";
const SNAPSHOT_ID = "snapshot-1";
const SESSIONS_URL = `/api/decks/${DECK_ID}/playtest-sessions`;
const SNAPSHOT_URL = `/api/decks/${DECK_ID}/snapshots/${SNAPSHOT_ID}`;

/** The deck as it is now: Divination left since the version was saved. */
const DECK_NOW = aDeck({
  id: DECK_ID,
  name: "Blue Moon",
  commander: aDeckCard({ id: "kenrith", name: "Kenrith" }),
  cards: [aDeckCard({ id: "study", name: "Rhystic Study", quantity: 40 })],
});

/** One card of the saved version, as the snapshot route answers it. */
function savedCard(name: string, overrides: object = {}) {
  return {
    name,
    quantity: 1,
    colorIdentity: [],
    scryfallId: `scryfall-${name}`,
    manaCost: "",
    cmc: 0,
    typeLine: "",
    oracleText: "",
    imageUri: "",
    category: "other",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const SAVED_VERSION = {
  name: "v1 budget",
  cards: [
    savedCard("Talrand, Sky Summoner", { isCommander: true }),
    savedCard("Divination", { quantity: 20 }),
  ],
};

/** A card search that found nothing. */
const NO_CARDS = { object: "list", total_cards: 0, has_more: false, data: [] };

const server = setupMsw(
  http.get(SESSIONS_URL, () =>
    HttpResponse.json({ sessions: [], summary: { total: 0 } })
  ),
  http.get(SNAPSHOT_URL, () => HttpResponse.json(SAVED_VERSION)),
  // In French the game asks for the cards' printed names, from the app's cache
  // and then from Scryfall; none is found here.
  http.get("/api/cache/search", () => HttpResponse.json(NO_CARDS)),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json(NO_CARDS)
  )
);

/** Opens the playtest of the saved version. */
function openVersion({ locale = "en" }: { readonly locale?: TestLocale } = {}) {
  const user = userEvent.setup();
  const onClose = vi.fn();
  renderWithProviders(
    <SavedVersionPlaytestSlot
      deck={DECK_NOW}
      snapshotId={SNAPSHOT_ID}
      onClose={onClose}
    />,
    { locale }
  );
  return { user, onClose };
}

beforeEach(() => {
  usePlaytestStore.setState({ engine: null, isActive: false, setup: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SavedVersionPlaytestSlot", () => {
  it("shows nothing and asks for nothing while no version is chosen", () => {
    renderWithProviders(
      <SavedVersionPlaytestSlot
        deck={DECK_NOW}
        snapshotId={null}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("deals the version's cards and starts its commander in the command zone", async () => {
    const { user } = openVersion();
    await user.click(
      await screen.findByRole("button", { name: /draw opening hand/i })
    );

    const engine = usePlaytestStore.getState().engine;
    expect(engine?.hand).toHaveLength(7);
    expect(engine?.library).toHaveLength(13);
    expect(
      new Set(
        [...(engine?.hand ?? []), ...(engine?.library ?? [])].map(
          (card) => card.name
        )
      )
    ).toEqual(new Set(["Divination"]));
    expect(engine?.commandZone.map((card) => card.name)).toEqual([
      "Talrand, Sky Summoner",
    ]);
  });

  it.each([
    [
      "en",
      "Saved version: v1 budget",
      "You are playing the saved version “v1 budget”. Your current deck does not change.",
      /draw opening hand/i,
    ],
    [
      "fr",
      "Version sauvegardée : v1 budget",
      "Vous jouez la version sauvegardée « v1 budget ». Votre deck actuel ne change pas.",
      /piocher la main de départ/i,
    ],
  ] as const)(
    "names the version before and during the game (%s)",
    async (locale, header, notice, start) => {
      const { user } = openVersion({ locale });

      expect(await screen.findByText(notice)).toBeInTheDocument();
      expect(screen.getByText(header)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: start }));
      expect(screen.getByText(header)).toBeInTheDocument();
    }
  );

  it("files the recorded run under the version played, then closes", async () => {
    const recorded: unknown[] = [];
    server.use(
      http.post(SESSIONS_URL, async ({ request }) => {
        recorded.push(await request.json());
        return HttpResponse.json({ sessions: [] }, { status: 201 });
      })
    );
    const { user, onClose } = openVersion();
    await user.click(
      await screen.findByRole("button", { name: /draw opening hand/i })
    );
    await user.click(screen.getByRole("button", { name: "Win" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(recorded).toEqual([
      expect.objectContaining({ result: "win", snapshotId: SNAPSHOT_ID }),
    ]);
  });

  it("says the version is gone when it was deleted meanwhile, and closes", async () => {
    server.use(
      http.get(SNAPSHOT_URL, () =>
        HttpResponse.json({ error: "Snapshot not found" }, { status: 404 })
      )
    );
    const { user, onClose } = openVersion();

    expect(
      await screen.findByText(
        "This snapshot was deleted, so it cannot be played."
      )
    ).toBeInTheDocument();
    const dialog = screen.getByRole("dialog", { name: "Playtest" });
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("asks a player whose session ended to sign in, not to try again", async () => {
    server.use(
      http.get(SNAPSHOT_URL, () =>
        HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
      )
    );
    openVersion();

    expect(
      await screen.findByText(
        "Your session has ended. Sign in again to use the history."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("says a failed read did not load, and reads the version again on Try again", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    server.use(
      http.get(
        SNAPSHOT_URL,
        () =>
          HttpResponse.json(
            { error: "Failed to read snapshot" },
            { status: 500 }
          ),
        { once: true }
      )
    );
    const { user } = openVersion();

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(
      await screen.findByText("Saved version: v1 budget")
    ).toBeInTheDocument();
  });
});
