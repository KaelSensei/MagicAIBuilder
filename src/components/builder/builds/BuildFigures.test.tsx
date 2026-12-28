/**
 * What the player reads of each build's bracket, legality and price: on the build's screen, in the
 * list of builds and between two lists (I-55 3.1, 3.6, 4.7 and 6.1 to 6.4).
 *
 * Sociable: the screen, the dialog, the page's build editor and the clients. The build routes are
 * the real handlers on the in-memory build store; MSW answers for Scryfall and Commander Spellbook.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useEffect } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  editBuild,
  listBuildCards,
  listBuilds,
  readBuild,
} from "@/app/api/decks/[id]/builds/builds-handler";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import type { BuildDetails } from "@/lib/deck/builds/deck-build-store";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { pageBuilds, useBuildEntry } from "./builds-on-page";
import { BuildEditorPanel } from "./BuildEditorPanel";
import { BuildsDialog } from "./BuildsDialog";
import { ComparedFigures } from "./ComparedFigures";

const DECK = { userId: "player-1", deckId: "atraxa" };
const TABLE = { deckId: DECK.deckId, slug: "table-b2" };

/** What Scryfall says of each card: its price, and whether Commander allows it. */
const PRICES: Record<string, string | null> = {
  Forest: "0.10",
  "Rhystic Study": "40.00",
  "Sol Ring": "1.50",
  Channel: "3.00",
  "Priceless Relic": null,
};
const NAMES = Object.keys(PRICES);
const idOf = (name: string) =>
  `00000000-0000-4000-8000-${String(NAMES.indexOf(name)).padStart(12, "0")}`;
const card = (name: string, over: Partial<NewDeckCard> = {}) =>
  newDeckCard(name, { scryfallId: idOf(name), ...over });

const FOREST = card("Forest", { quantity: 6 });
const STUDY = card("Rhystic Study", { isGameChanger: true });
const RING = card("Sol Ring");
const MAIN = [FOREST, RING];
const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((row, index) => ({
    notes: null,
    ...row,
    id: `row-${index}`,
    deckId: DECK.deckId,
  }));

let builds: InMemoryDeckBuilds;
let isScryfallUp: boolean;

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
  forgetSharePage: async () => undefined,
};

type Ids = { id: string; buildId: string };
const BUILD_ROUTE = "/api/decks/:id/builds/:buildId";
const server = setupMsw(
  http.get<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get<{ id: string }>(
    "/api/decks/:id/build-cards",
    ({ request, params }) =>
      listBuildCards(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get<Ids>(BUILD_ROUTE, ({ request, params }) =>
    readBuild(ports)(request, { params: Promise.resolve(params) })
  ),
  http.patch<Ids>(BUILD_ROUTE, ({ request, params }) =>
    editBuild(ports)(request, { params: Promise.resolve(params) })
  ),
  http.post<never, { identifiers: { id: string }[] }>(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      if (!isScryfallUp) return new HttpResponse(null, { status: 400 });
      const { identifiers } = await request.json();
      const data = identifiers.map(({ id }) => {
        const name = NAMES.find((known) => idOf(known) === id) ?? "";
        return aScryfallCard({
          id,
          name,
          prices: { usd: PRICES[name] },
          legalities: { commander: name === "Channel" ? "banned" : "legal" },
        });
      });
      return HttpResponse.json({ data, not_found: [] });
    }
  )
);

const read = (cards: readonly NewDeckCard[]) => cards.map(buildCardOf);

async function addBuild(
  wanted: readonly NewDeckCard[],
  details: Partial<BuildDetails> = {}
) {
  await builds.store.create(DECK, {
    details: {
      name: "Table B2",
      description: null,
      targetBracket: null,
      manualBracket: null,
      ...details,
    },
    changes: changesBetween(read(MAIN), read(wanted)),
    mainFingerprint: mainFingerprint(stored(MAIN)),
  });
}

beforeEach(() => {
  isScryfallUp = true;
  builds = inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    cards: stored(MAIN),
  });
  pageBuilds.entries.setState({}, true);
});

/** The build's screen without the site's header. */
function TableB2() {
  const entry = useBuildEntry(TABLE);
  useEffect(() => void pageBuilds.open(TABLE), []);
  return entry?.kind === "open" ? (
    <BuildEditorPanel address={TABLE} build={entry.build} />
  ) : null;
}

describe("on a build's screen", () => {
  const figures = () =>
    screen.findByRole("region", { name: "Legality, bracket and price" });
  const openBuild = async () => {
    renderWithProviders(<TableB2 />);
    return within(await figures());
  };
  const target = (shown: Awaited<ReturnType<typeof openBuild>>) =>
    shown.getByRole("combobox", { name: "Target bracket" });

  it("reads the legality, the estimate and the price of the build's own list", async () => {
    await addBuild([...MAIN, STUDY]);

    const shown = await openBuild();

    expect(
      shown.getByText("Estimated bracket 3: Clash (combos not checked)")
    ).toBeVisible();
    expect(
      await shown.findByText("Every card is legal in Commander.")
    ).toBeVisible();
    // 6 Forests, a Sol Ring and a Rhystic Study.
    expect(shown.getByText("USD 42.10", { exact: false })).toBeVisible();
    expect(
      shown.getByText("USD 40.00 more than the main build", { exact: false })
    ).toBeVisible();
    expect(shown.getByText(/^Prices from Scryfall, not a quote/)).toBeVisible();
  });

  it("names a banned card, and leaves the sideboard out of every figure (6.3)", async () => {
    await addBuild([
      ...MAIN,
      card("Channel"),
      card("Rhystic Study", { isGameChanger: true, zone: "sideboard" }),
    ]);

    const shown = await openBuild();

    expect(
      await shown.findByText("1 card is not legal in Commander")
    ).toBeVisible();
    expect(shown.getByText(/^Estimated bracket 1/)).toBeVisible();
    expect(shown.getByText("USD 5.10", { exact: false })).toBeVisible();
  });

  it("says which cards have no price instead of counting them as free", async () => {
    await addBuild([...MAIN, card("Priceless Relic")]);

    const shown = await openBuild();

    expect(
      await shown.findByText("1 card with no USD from Scryfall")
    ).toBeVisible();
    expect(
      shown.getByText(
        "Cards without a price are left out, so the difference is not exact."
      )
    ).toBeVisible();
  });

  it("says that nothing was checked when Scryfall does not answer, then asks again", async () => {
    isScryfallUp = false;
    await addBuild([...MAIN, STUDY]);
    const shown = await openBuild();
    await shown.findByText(/^The legality check did not run/);
    expect(shown.queryByText(/USD/)).toBeNull();

    isScryfallUp = true;
    await userEvent.click(shown.getByRole("button", { name: "Try again" }));

    expect(
      await shown.findByText("Every card is legal in Commander.")
    ).toBeVisible();
  });

  it("warns in words once the target is under the estimate (4.7), and stores the target", async () => {
    await addBuild([...MAIN, STUDY]);
    const shown = await openBuild();
    expect(target(shown)).toHaveValue("");

    await userEvent.selectOptions(target(shown), "2");

    const warning =
      "The estimated bracket (3) is above the target bracket (2).";
    expect(await shown.findByText(warning)).toBeVisible();
    const [kept] = await builds.store.readWhole(DECK.userId, [DECK.deckId]);
    expect(kept?.builds[0].summary).toMatchObject({
      targetBracket: 2,
      manualBracket: null,
    });
    expect(kept?.main.targetBracket).toBe(3);

    await userEvent.selectOptions(target(shown), "");
    await waitFor(() => expect(shown.queryByText(warning)).toBeNull());
  });

  it("shows the bracket set by hand beside the estimate, never in its place", async () => {
    await addBuild([...MAIN, STUDY]);
    const shown = await openBuild();

    await userEvent.selectOptions(
      shown.getByRole("combobox", { name: "Bracket set by hand" }),
      "4"
    );

    expect(await shown.findByText("Bracket 4, set by you")).toBeVisible();
    expect(shown.getByText(/^Estimated bracket 3/)).toBeVisible();
  });

  it("goes back to the stored target when the new one was not saved", async () => {
    await addBuild(MAIN, { targetBracket: 2 });
    server.use(
      http.patch(BUILD_ROUTE, () => new HttpResponse(null, { status: 500 }))
    );
    const shown = await openBuild();

    await userEvent.selectOptions(target(shown), "4");

    expect(await shown.findByRole("alert")).toHaveTextContent(
      "The bracket was not saved."
    );
    expect(target(shown)).toHaveValue("2");
  });
});

describe("in the list of builds", () => {
  const row = async (name: string) => {
    const item = (await screen.findByText(name)).closest("li");
    if (!item) throw new Error(`No row for ${name}`);
    return within(item);
  };
  const openList = () =>
    renderWithProviders(
      <BuildsDialog
        deckId={DECK.deckId}
        shownSlug={null}
        open
        onClose={() => undefined}
      />
    );

  it("gives each build and the main one its bracket and its legality", async () => {
    await addBuild([...MAIN, STUDY, card("Channel")], { targetBracket: 2 });
    openList();

    const main = await row("Main build");
    expect(
      await main.findByText("Every card is legal in Commander.")
    ).toBeVisible();
    expect(main.getByText(/^Estimated bracket 1: Exhibition/)).toBeVisible();
    expect(main.getByText("Target bracket 3")).toBeVisible();
    const table = await row("Table B2");
    expect(table.getByText(/^Estimated bracket 3: Clash/)).toBeVisible();
    expect(table.getByText("1 card is not legal in Commander")).toBeVisible();
    expect(
      table.getByText(
        "The estimated bracket (3) is above the target bracket (2)."
      )
    ).toBeVisible();
  });

  it("looks the combos up for eight lists at most, and says which were not checked", async () => {
    const lands = Array.from({ length: 10 }, (_, index) =>
      card(`Land ${index}`)
    );
    for (let index = 0; index < 9; index += 1) {
      await addBuild([...MAIN, ...lands, card(`Own card ${index}`)], {
        name: `Build ${index}`,
      });
    }
    let lookups = 0;
    server.use(
      http.post("/api/combos", () => {
        lookups += 1;
        return HttpResponse.json({ combos: [] });
      })
    );
    openList();

    const first = await row("Build 0");
    expect(
      await first.findByText("Estimated bracket 1: Exhibition")
    ).toBeVisible();
    const last = await row("Build 8");
    expect(
      last.getByText("Estimated bracket 1: Exhibition (combos not checked)")
    ).toBeVisible();
    // The main build is the eighth list, and too short to be looked up.
    expect(lookups).toBe(7);
  });

  it("still opens a build when the figures cannot be read, and says so", async () => {
    await addBuild([...MAIN, STUDY]);
    server.use(
      http.get(
        "/api/decks/:id/build-cards",
        () => new HttpResponse(null, { status: 500 })
      )
    );
    openList();

    expect(
      await screen.findByText(
        "The brackets and the legality of the builds could not be loaded."
      )
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Open Table B2" })).toBeEnabled();
  });
});

describe("between two lists", () => {
  const compare = (after: readonly NewDeckCard[]) =>
    renderWithProviders(
      <ComparedFigures
        format="commander"
        before={{ name: "Main build", cards: read(MAIN) }}
        after={{ name: "Table B2", cards: read(after) }}
      />
    );
  const line = (name: string) =>
    within(screen.getByRole("row", { name: new RegExp(`^${name}`) }))
      .getAllByRole("cell")
      .map((cell) => cell.textContent);

  it("shows the bracket, the legality and the price before and after (3.6)", async () => {
    compare([FOREST, STUDY, card("Channel")]);

    expect(
      await screen.findByText(/^The price goes up by USD.41\.50\.$/)
    ).toBeVisible();
    expect(line("Estimated bracket")).toEqual([
      "Estimated bracket 1: Exhibition (combos not checked)",
      "Estimated bracket 3: Clash (combos not checked)",
    ]);
    expect(line("Legality")).toEqual([
      "Every card is legal in Commander.",
      "1 card is not legal in Commander",
    ]);
    expect(line("Price")).toEqual([
      expect.stringContaining("2.10"),
      expect.stringContaining("43.60"),
    ]);
  });

  it("gives no difference when one of the two has no price at all", async () => {
    compare([card("Priceless Relic")]);

    expect(
      await screen.findByText(/^The difference in price is not known/)
    ).toBeVisible();
  });
});
