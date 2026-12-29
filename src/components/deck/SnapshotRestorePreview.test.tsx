/**
 * Restoring a snapshot of a deck that has builds (I-55 5.4): the builds follow the main build, so the
 * player sees what happens to each of them before the deck is written.
 *
 * Sociable: the panel on the real clients and rules; MSW answers the routes.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@/components/playtest/SavedVersionPlaytest";
import "@/components/builder/builds/RestorePreview";
import "./SnapshotList";
import { useToastStore } from "@/hooks/useToast";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { SnapshotsPanel } from "./SnapshotsPanel";

const DECK_ID = "deck-with-builds";
const ROUTE = `/api/decks/${DECK_ID}`;
const card = (name: string, quantity = 1) =>
  buildCardOf(newDeckCard(name, { quantity, typeLine: "Artifact" }));
const MAIN = [card("Sol Ring"), card("Opt"), card("Forest", 6)];
const SAVED = [card("Sol Ring"), card("Forest", 8)];

let deck: DeckBuildCards;
/** The versions the restores named. */
let restores: (string | null)[];

const buildNamed = (name: string, cards: typeof MAIN) => ({
  id: name,
  name,
  targetBracket: null,
  changes: changesBetween(MAIN, cards),
});

const server = setupMsw(
  http.get(`${ROUTE}/snapshots`, () =>
    HttpResponse.json([
      {
        id: "snapshot-1",
        name: "Before the cuts",
        commander: null,
        cardCount: 9,
        createdAt: "2026-11-09T12:00:00.000Z",
      },
    ])
  ),
  http.get(`${ROUTE}/build-cards`, () => HttpResponse.json(deck)),
  http.get(`${ROUTE}/snapshots/snapshot-1/cards`, () =>
    HttpResponse.json({ cards: SAVED })
  ),
  http.post(`${ROUTE}/snapshots/snapshot-1/restore`, ({ request }) => {
    const version = new URL(request.url).searchParams.get("expectedVersion");
    restores.push(version);
    return version === null || version === String(deck.version)
      ? HttpResponse.json({ success: true })
      : HttpResponse.json({ error: "Stale" }, { status: 409 });
  }),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ data: [], not_found: [] })
  ),
  http.post("/api/combos", () => HttpResponse.json({ combos: [] }))
);

beforeEach(() => {
  restores = [];
  useToastStore.setState({ toasts: [] });
  deck = {
    version: 4,
    listsFingerprint: "lists",
    main: MAIN,
    builds: [
      buildNamed("Table B2", [
        card("Sol Ring"),
        card("Opt"),
        card("Forest", 4),
      ]),
      buildNamed("No Opt", [card("Sol Ring"), card("Forest", 6)]),
    ],
  };
});

/** Presses Restore, then Confirm, on the only snapshot. */
async function askToRestore() {
  const onRestore = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(
    <SnapshotsPanel
      deckId={DECK_ID}
      currentDeck={aDeck()}
      onRestore={onRestore}
    />
  );
  await user.click(screen.getByRole("button", { name: "Snapshot list" }));
  await user.click(
    await screen.findByRole("button", { name: "Restore to this snapshot" })
  );
  await user.click(screen.getByRole("button", { name: "Confirm" }));
  return { user, onRestore };
}
const question = () =>
  screen.findByRole("dialog", { name: "Restore “Before the cuts”?" });

describe("restoring a snapshot of a deck with builds", () => {
  it("shows what happens to each build, and writes nothing before the player confirms", async () => {
    const { user, onRestore } = await askToRestore();
    const dialog = await question();

    expect(
      within(dialog).getByText(
        "1 change will be set aside for you to check: Forest."
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/will no longer be a difference.*Opt\.$/)
    ).toBeInTheDocument();
    expect(restores).toEqual([]);

    await user.click(
      within(dialog).getByRole("button", { name: "Restore this version" })
    );
    await waitFor(() => expect(onRestore).toHaveBeenCalledTimes(1));
    expect(restores).toEqual(["4"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("restores nothing when the player goes back, and gives the keyboard a place", async () => {
    const { user, onRestore } = await askToRestore();
    await user.click(
      within(await question()).getByRole("button", { name: "Cancel" })
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The question's own button is gone: the focus is on the row, or on the list's button.
    expect(document.activeElement?.tagName).toBe("BUTTON");
    expect(restores).toEqual([]);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it("asks again, with the builds of now, when the deck changed meanwhile", async () => {
    const { user, onRestore } = await askToRestore();
    const dialog = await question();
    deck = {
      ...deck,
      version: 5,
      builds: [...deck.builds, buildNamed("Same as main", MAIN)],
    };
    const confirm = within(dialog).getByRole("button", {
      name: "Restore this version",
    });
    await user.click(confirm);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /^This deck changed in the meantime, so nothing was done/
    );
    expect(
      within(dialog).getByRole("heading", { name: "Same as main" })
    ).toBeInTheDocument();
    expect(onRestore).not.toHaveBeenCalled();

    await user.click(confirm);
    await waitFor(() => expect(onRestore).toHaveBeenCalledTimes(1));
    expect(restores).toEqual(["4", "5"]);
  });

  it("restores nothing when the builds cannot be read, and says so", async () => {
    server.use(
      http.get(`${ROUTE}/build-cards`, () =>
        HttpResponse.json({ error: "Internal error" }, { status: 500 })
      )
    );
    const { onRestore } = await askToRestore();

    await waitFor(() =>
      expect(
        useToastStore.getState().toasts.map(({ message }) => message)
      ).toEqual(["The deck was not restored. Please try again."])
    );
    expect(restores).toEqual([]);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it("restores at once a deck without another build, as before", async () => {
    deck = { ...deck, builds: [] };
    const { onRestore } = await askToRestore();

    await waitFor(() => expect(onRestore).toHaveBeenCalledTimes(1));
    expect(restores).toEqual([null]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
