/**
 * Playtesting the build on screen (I-55 7.6): the game deals the build's own list, says which build
 * it is, and what the player records and saves stays with that build.
 *
 * Sociable: the button, the playtest, the page's build editor and its client. The build routes are
 * the real handlers on the in-memory build store; MSW answers for the playtests route, which has
 * its own tests (`playtest-sessions/route.builds.test.ts`).
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useEffect } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  listBuilds,
  readBuild,
} from "@/app/api/decks/[id]/builds/builds-handler";
import { editBuildCardsRoute } from "@/app/api/decks/[id]/builds/[buildId]/cards/build-cards-handler";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { createBrowserSavedGameStore } from "@/lib/playtest/browser-saved-game-store";
import { usePlaytestStore } from "@/lib/playtest/store";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { pageBuilds, useBuildEntry } from "./builds-on-page";
import { PlaytestBuildButton } from "./PlaytestBuildButton";
// Loaded with the file, so the button's own dynamic import answers at once.
import "./BuildPlaytest";

const DECK = { userId: "player-1", deckId: "atraxa" };
const TABLE = { deckId: DECK.deckId, slug: "table-b2" };
const SESSIONS_URL = "/api/decks/:id/playtest-sessions";
const NO_CARDS = { object: "list", total_cards: 0, has_more: false, data: [] };

const ATRAXA = newDeckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const FOREST = newDeckCard("Forest", { quantity: 20 });
const RING = newDeckCard("Sol Ring");
const STUDY = newDeckCard("Rhystic Study", { scryfallId: "study-of-table" });
const MAIN = [ATRAXA, FOREST, RING];
const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((row, index) => ({
    notes: null,
    ...row,
    id: `row-${index}`,
    deckId: DECK.deckId,
  }));

let builds: InMemoryDeckBuilds;
let buildId: string;
let historyAsked: (string | null)[];
let recorded: unknown[];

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
        id: DECK.userId,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        onboardingDone: true,
      },
    },
  }),
  writeBudget: budget,
  cardsBudget: budget,
};

type Ids = { id: string; buildId: string };
const CARDS_ROUTE = "/api/decks/:id/builds/:buildId/cards";
const server = setupMsw(
  http.get<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get<Ids>("/api/decks/:id/builds/:buildId", ({ request, params }) =>
    readBuild(ports)(request, { params: Promise.resolve(params) })
  ),
  http.patch<Ids>(CARDS_ROUTE, ({ request, params }) =>
    editBuildCardsRoute(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get(SESSIONS_URL, ({ request }) => {
    historyAsked.push(new URL(request.url).searchParams.get("build"));
    return HttpResponse.json({ sessions: [], summary: { total: 0 } });
  }),
  http.post(SESSIONS_URL, async ({ request }) => {
    recorded.push(await request.json());
    return HttpResponse.json({ sessions: [] }, { status: 201 });
  }),
  // In French the game asks for the cards' printed names; none is found here.
  http.get("/api/cache/search", () => HttpResponse.json(NO_CARDS)),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json(NO_CARDS)
  )
);

beforeEach(async () => {
  historyAsked = [];
  recorded = [];
  localStorage.clear();
  pageBuilds.entries.setState({}, true);
  usePlaytestStore.setState({ engine: null, isActive: false, setup: null });
  builds = inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    cards: stored(MAIN),
  });
  // The build plays a Study for the Ring, and 10 Forests.
  const wanted = [ATRAXA, { ...FOREST, quantity: 10 }, STUDY];
  const created = await builds.store.create(DECK, {
    details: {
      name: "Table B2",
      description: null,
      targetBracket: null,
      manualBracket: null,
    },
    changes: changesBetween(MAIN.map(buildCardOf), wanted.map(buildCardOf)),
    mainFingerprint: mainFingerprint(stored(MAIN)),
  });
  if (created.kind !== "created") throw new Error(created.kind);
  buildId = created.summary.id;
});

/** The part of the build's screen the playtest opens from. */
function TableB2() {
  const entry = useBuildEntry(TABLE);
  useEffect(() => void pageBuilds.open(TABLE), []);
  return entry?.kind === "open" ? (
    <PlaytestBuildButton address={TABLE} />
  ) : null;
}

const WORDS = {
  en: { open: "Playtest this build", deal: "Draw opening hand" },
  fr: {
    open: "Tester cette configuration",
    deal: "Piocher la main de départ",
  },
} as const;

async function openScreen(locale: "en" | "fr" = "en") {
  const user = userEvent.setup();
  const testLocale: TestLocale = locale;
  const { unmount } = renderWithProviders(<TableB2 />, {
    locale: testLocale,
    session: { user: { id: "ada" }, expires: "2027-12-31T00:00:00.000Z" },
  });
  const press = async (name: string) =>
    user.click(await screen.findByRole("button", { name }));
  return {
    press,
    unmount,
    openPlaytest: () => press(WORDS[locale].open),
    deal: () => press(WORDS[locale].deal),
  };
}

/** Every card dealt, with its copies. */
const dealt = () => {
  const { engine } = usePlaytestStore.getState();
  if (!engine) throw new Error("No game");
  const copies = new Map<string, number>();
  for (const { name } of [...engine.hand, ...engine.library]) {
    copies.set(name, (copies.get(name) ?? 0) + 1);
  }
  return Object.fromEntries(copies);
};

describe("playtesting a build", () => {
  it("deals the build's list, in its printings, with its command zone", async () => {
    const { openPlaytest, deal } = await openScreen();
    await openPlaytest();
    await deal();

    expect(dealt()).toEqual({ Forest: 10, "Rhystic Study": 1 });
    const { engine } = usePlaytestStore.getState();
    expect(engine?.commandZone.map(({ name }) => name)).toEqual([ATRAXA.name]);
    expect(
      [...(engine?.hand ?? []), ...(engine?.library ?? [])].find(
        ({ name }) => name === "Rhystic Study"
      )?.scryfallId
    ).toBe("study-of-table");
  });

  it.each([
    [
      "en",
      "Build: Table B2",
      "You are playing the build “Table B2”, not the main build. The results you record stay with this build.",
    ],
    [
      "fr",
      "Configuration : Table B2",
      "Vous jouez la configuration « Table B2 », pas la configuration principale. Les résultats que vous enregistrez restent avec cette configuration.",
    ],
  ] as const)(
    "says which build it is, before the game and during it (%s)",
    async (locale, header, notice) => {
      const { openPlaytest, deal } = await openScreen(locale);
      await openPlaytest();

      expect(await screen.findByText(notice)).toBeVisible();
      expect(screen.getByText(header)).toBeVisible();
      expect(screen.queryByText(/review|attend votre vérification/)).toBeNull();
      await deal();
      expect(screen.getByText(header)).toBeVisible();
      expect(screen.queryByText(notice)).toBeNull();
    }
  );

  it("records the run for the build, and reads the build's runs alone", async () => {
    const { openPlaytest, deal, press } = await openScreen();
    await openPlaytest();
    await waitFor(() => expect(historyAsked).toEqual([buildId]));
    await deal();
    await press("Win");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(recorded).toEqual([
      expect.objectContaining({ result: "win", buildId }),
    ]);
    expect(recorded[0]).not.toHaveProperty("snapshotId");
  });

  it("calls the record shown the build's own", async () => {
    server.use(
      http.get(SESSIONS_URL, () =>
        HttpResponse.json({
          sessions: [],
          summary: {
            total: 2,
            winRate: 50,
            averageWinTurns: 8,
            mulligans: {},
            matchups: {},
            trend: [],
          },
        })
      )
    );
    const { openPlaytest } = await openScreen();
    await openPlaytest();

    expect(await screen.findByText("This build's record")).toBeVisible();
    expect(screen.queryByText("This deck's record")).toBeNull();
  });

  it("plays the main build's copies for a change held for review, and says so", async () => {
    builds.setCards(stored([ATRAXA, { ...FOREST, quantity: 24 }, RING]));
    const { openPlaytest, deal } = await openScreen();
    await openPlaytest();

    expect(
      await screen.findByText(
        "1 change waits for your review. The main build’s version of that card is played until then."
      )
    ).toBeVisible();
    await deal();
    expect(dealt()).toMatchObject({ Forest: 24 });
  });

  it("keeps a saved game of its own, apart from the main build's", async () => {
    const { openPlaytest, deal, press } = await openScreen();
    await openPlaytest();
    await deal();
    await press("Save game");

    expect(
      await screen.findByText(
        "Game saved in this browser. Resume it from the playtest of this build."
      )
    ).toBeVisible();
    const kept = createBrowserSavedGameStore();
    const slot = { accountId: "ada", deckId: DECK.deckId };
    expect(kept.read(slot)).toEqual({ kind: "none" });
    expect(kept.read({ ...slot, buildId }).kind).toBe("game");

    await press("Close playtest");
    await openPlaytest();
    expect(
      await screen.findByText(
        /^Undo starts again from the resumed game\. Each build/
      )
    ).toBeVisible();
    await press("Resume game");
    expect(dealt()).toEqual({ Forest: 10, "Rhystic Study": 1 });
  });

  it("waits for the edits on their way, then plays them", async () => {
    const { openPlaytest, deal } = await openScreen();
    await screen.findByRole("button", { name: WORDS.en.open });
    pageBuilds.edit(TABLE, {
      kind: "setLine",
      zone: "main",
      card: null,
      name: "Forest",
      quantity: 12,
    });
    await openPlaytest();
    await deal();

    expect(dealt()).toMatchObject({ Forest: 12 });
    const kept = await builds.store.find({ ...DECK, buildId });
    expect(JSON.stringify(kept?.changes)).toContain("12");
  });

  it("does not play edits that could not be saved: the run would be filed under other cards", async () => {
    server.use(
      http.patch(CARDS_ROUTE, () => new HttpResponse(null, { status: 500 }))
    );
    const { openPlaytest, press } = await openScreen();
    await screen.findByRole("button", { name: WORDS.en.open });
    pageBuilds.edit(TABLE, {
      kind: "setLine",
      zone: "main",
      card: null,
      name: "Forest",
      quantity: 12,
    });
    await openPlaytest();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The last changes of this build are not saved, so it cannot be played yet."
    );
    await press("Close");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
