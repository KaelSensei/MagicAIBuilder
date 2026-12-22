/**
 * The History panel's "Changes since the last playtest" (I-82): closed until
 * the player opens it, then the cards added, cut or changed in quantity since
 * the list of the latest recorded playtest, or why there is nothing to
 * compare. MSW serves the two routes it reads; any other request fails the
 * test, so a test without a handler proves that nothing is asked.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type { Deck } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PlaytestChanges } from "./PlaytestChanges";
import { PlaytestChangesSlot } from "./PlaytestChangesSlot";

const DECK_ID = "deck-1";
const SESSIONS_URL = `/api/decks/${DECK_ID}/playtest-sessions`;
const SNAPSHOT_URL = `/api/decks/${DECK_ID}/snapshots/:snapshotId`;

const ATRAXA = aDeckCard({ id: "atraxa", name: "Atraxa, Praetors' Voice" });
const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });

/** The deck now: Rhystic Study came in, Divination left, two Forests more. */
const DECK_NOW = aDeck({
  id: DECK_ID,
  commander: ATRAXA,
  cards: [
    SOL_RING,
    aDeckCard({ id: "forest", name: "Forest", quantity: 12 }),
    aDeckCard({ id: "study", name: "Rhystic Study" }),
  ],
});

/** The list the latest playtest was played with. */
const LIST_PLAYED = [
  { name: ATRAXA.name, quantity: 1, colorIdentity: [] },
  { name: "Sol Ring", quantity: 1, colorIdentity: [] },
  { name: "Forest", quantity: 10, colorIdentity: ["G"] },
  { name: "Divination", quantity: 1, colorIdentity: ["U"] },
];

/** The latest playtest, as the sessions route answers it. */
const LATEST = {
  id: "session-2",
  deckId: DECK_ID,
  userId: "owner-1",
  result: "win",
  turns: 7,
  mulliganCount: 0,
  snapshotId: "snapshot-2",
  createdAt: "2026-12-20T18:00:00.000Z",
};

const EARLIER = {
  ...LATEST,
  id: "session-1",
  result: "loss",
  snapshotId: "snapshot-1",
  createdAt: "2026-12-01T18:00:00.000Z",
};

const server = setupMsw();

/** Serves the deck's recorded playtests, newest first. */
function servePlaytests(...sessions: readonly object[]): void {
  server.use(http.get(SESSIONS_URL, () => HttpResponse.json({ sessions })));
}

/** Serves the list the latest playtest was filed under, and no other. */
function serveListPlayed(cards: readonly object[] = LIST_PLAYED): void {
  server.use(
    http.get(SNAPSHOT_URL, ({ params }) =>
      params.snapshotId === LATEST.snapshotId
        ? HttpResponse.json({ cards })
        : HttpResponse.json({ error: "Snapshot not found" }, { status: 404 })
    )
  );
}

/** Renders the closed section and opens it. */
async function openChanges({
  deck = DECK_NOW,
  locale = "en",
}: { readonly deck?: Deck; readonly locale?: TestLocale } = {}) {
  const user = userEvent.setup();
  const view = renderWithProviders(
    <PlaytestChangesSlot
      deckId={deck.id}
      currentDeck={deck}
      savedListsRevision={0}
    />,
    { locale }
  );
  await user.click(screen.getByRole("button"));
  return { user, ...view };
}

/** @returns the rows of the list under `heading`, as they read */
async function rowsUnder(heading: string): Promise<readonly string[]> {
  const list = await screen.findByRole("list", { name: heading });
  return within(list)
    .getAllByRole("listitem")
    .map((row) => row.textContent ?? "");
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PlaytestChangesSlot", () => {
  it("asks for nothing while closed, and says so to a screen reader", () => {
    renderWithProviders(
      <PlaytestChangesSlot
        deckId={DECK_ID}
        currentDeck={DECK_NOW}
        savedListsRevision={0}
      />
    );

    expect(
      screen.getByRole("button", { name: "Changes since the last playtest" })
    ).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("status")).toBeNull();
  });

  // The definition of done of I-82, AC-82-01 and AC-82-02.
  it("names the latest playtest and lists the card added, the card cut and the quantity changed, and no other", async () => {
    servePlaytests(LATEST, EARLIER);
    serveListPlayed();

    await openChanges();

    expect(await rowsUnder("Added")).toEqual(["Rhystic Study×1"]);
    expect(await rowsUnder("Cut")).toEqual(["Divination×1"]);
    expect(await rowsUnder("Quantity changed")).toEqual(["Forest10 to 12"]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Compared with your playtest of Dec 20, 2026: win, turn 7."
    );
  });

  it("reads in French", async () => {
    servePlaytests(LATEST);
    serveListPlayed();

    await openChanges({ locale: "fr" });

    expect(await rowsUnder("Ajoutées")).toEqual(["Rhystic Study×1"]);
    expect(await rowsUnder("Retirées")).toEqual(["Divination×1"]);
    expect(await rowsUnder("Quantité modifiée")).toEqual(["Forestde 10 à 12"]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Comparé à votre test du 20 déc. 2026 : victoire, tour 7."
    );
    expect(
      screen.getByRole("button", { name: "Changements depuis le dernier test" })
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("follows the deck as it is edited, down to saying that nothing changed", async () => {
    servePlaytests(LATEST);
    serveListPlayed([{ name: "Sol Ring", quantity: 1, colorIdentity: [] }]);
    const { rerender } = await openChanges();
    expect(await rowsUnder("Added")).toHaveLength(3);

    rerender(
      <PlaytestChangesSlot
        deckId={DECK_ID}
        currentDeck={aDeck({ id: DECK_ID, commander: null, cards: [SOL_RING] })}
        savedListsRevision={0}
      />
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Same cards as in your playtest of Dec 20, 2026: win, turn 7. Nothing was added, cut or changed in quantity."
    );
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("names the playtest compared with when cards were only added", async () => {
    servePlaytests(LATEST);
    serveListPlayed(LIST_PLAYED.filter((card) => card.name === ATRAXA.name));

    await openChanges();

    expect(await rowsUnder("Added")).toHaveLength(3);
    expect(screen.queryByRole("list", { name: "Cut" })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/^Compared with/);
  });

  // AC-82-102: the list may be deleted while the section is closed, in another tab.
  it("reads the list again when it is opened again, and shows nothing from memory meanwhile", async () => {
    servePlaytests(LATEST);
    serveListPlayed();
    const { user } = await openChanges();
    expect(await rowsUnder("Cut")).toEqual(["Divination×1"]);
    const answer = Promise.withResolvers<void>();
    server.use(
      http.get(SNAPSHOT_URL, async () => {
        await answer.promise;
        return HttpResponse.json(
          { error: "Snapshot not found" },
          { status: 404 }
        );
      })
    );
    const button = screen.getByRole("button");

    await user.click(button);
    await user.click(button);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Comparing with the list you last played…"
    );
    expect(screen.queryByText("Divination")).toBeNull();
    answer.resolve();
    expect(
      await screen.findByText(/^The list played on Dec 20, 2026 is not saved/)
    ).toBeInTheDocument();
  });

  it("says that no playtest is recorded, and what to do", async () => {
    servePlaytests();

    await openChanges();

    expect(
      await screen.findByText(/^No playtest is recorded for this deck\./)
    ).toBeInTheDocument();
  });

  it("says that the latest playtest has no saved list, rather than comparing with an earlier one", async () => {
    servePlaytests({ ...LATEST, snapshotId: undefined }, EARLIER);

    await openChanges();

    expect(
      await screen.findByText(
        /^The list played on Dec 20, 2026 is not saved, so there is nothing to compare\./
      )
    ).toBeInTheDocument();
  });

  it("stops showing a list once its snapshot is deleted", async () => {
    servePlaytests(LATEST);
    serveListPlayed();
    const { rerender } = await openChanges();
    expect(await rowsUnder("Cut")).toEqual(["Divination×1"]);
    server.use(
      http.get(SNAPSHOT_URL, () =>
        HttpResponse.json({ error: "Snapshot not found" }, { status: 404 })
      )
    );

    rerender(
      <PlaytestChangesSlot
        deckId={DECK_ID}
        currentDeck={DECK_NOW}
        savedListsRevision={1}
      />
    );

    expect(
      await screen.findByText(/^The list played on Dec 20, 2026 is not saved/)
    ).toBeInTheDocument();
    expect(screen.queryByText("Divination")).toBeNull();
  });

  it.each([
    ["the recorded playtests", SESSIONS_URL],
    ["the list played", SNAPSHOT_URL],
  ])(
    "says in words that %s could not be read, and Try again reads them",
    async (_what, failingUrl) => {
      servePlaytests(LATEST);
      serveListPlayed();
      server.use(
        http.get(
          failingUrl,
          () => HttpResponse.json({ error: "db down" }, { status: 500 }),
          { once: true }
        )
      );
      const { user } = await openChanges();
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not compare the deck with your last playtest."
      );

      await user.click(screen.getByRole("button", { name: "Try again" }));

      expect(await rowsUnder("Added")).toEqual(["Rhystic Study×1"]);
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  it("asks a player whose session ended to sign in, without a Try again that cannot help", async () => {
    server.use(
      http.get(SESSIONS_URL, () =>
        HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
      )
    );

    await openChanges();

    expect(
      await screen.findByText(
        /Sign in to see what changed since the last one\./
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  // AC-82-06: a guest's deck lives in the browser and has no recorded playtest.
  it("tells a guest that playtests need an account, and asks the server for nothing", async () => {
    await openChanges({ deck: aDeck({ id: GUEST_DECK_ID }) });

    expect(
      await screen.findByText(/^Playtests are recorded on your account\./)
    ).toBeInTheDocument();
  });

  it("says that its code could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    servePlaytests();
    const user = userEvent.setup();
    const { importCode, calls } = controlledImport<typeof PlaytestChanges>();
    renderWithProviders(
      <PlaytestChangesSlot
        deckId={DECK_ID}
        currentDeck={DECK_NOW}
        savedListsRevision={0}
        code={onDemandPart("PlaytestChanges", importCode)}
      />
    );
    expect(calls).toHaveLength(0);
    await user.click(screen.getByRole("button"));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Comparing with the list you last played…"
    );

    await act(async () => calls[0].reject(aChunkLoadError()));
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(PlaytestChanges));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(/^No playtest/)
    );
  });
});
