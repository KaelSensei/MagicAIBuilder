/**
 * A deck's builds in the builder (I-55 slice 3): the player creates one, edits it and goes back,
 * and always reads which of the two they are editing.
 *
 * Sociable: the page, the real stores and clients. The build routes are the real handlers on the
 * in-memory build store, which has the contract of the PostgreSQL one; MSW serves the rest.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { SessionContext } from "next-auth/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { ReactElement } from "react";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { editBuildCardsRoute } from "@/app/api/decks/[id]/builds/[buildId]/cards/build-cards-handler";
import {
  makeMainRoute,
  promoteRoute,
} from "@/app/api/decks/[id]/builds/[buildId]/move-main-handlers";
import { reviewBuildRoute } from "@/app/api/decks/[id]/builds/[buildId]/review/review-handler";
import {
  createBuild,
  deleteBuild,
  editBuild,
  listBuilds,
  listBuildCards,
  readBuild,
} from "@/app/api/decks/[id]/builds/builds-handler";
import { readSnapshotCards } from "@/app/api/decks/[id]/snapshots/[snapshotId]/cards/snapshot-cards-handler";
import { buildBulkEditCode } from "@/components/builder/builds/BuildBulkEditSlot";
import { compareBuildsCode } from "@/components/builder/builds/CompareBuildsSlot";
import { buildScreenCode } from "@/components/builder/builds/BuildScreenSlot";
import {
  makeMainCode,
  promoteCode,
} from "@/components/builder/builds/MoveMainButtons";
import { buildsDialogCode } from "@/components/builder/builds/BuildSwitcher";
import { pageBuilds } from "@/components/builder/builds/builds-on-page";
import { showBuild } from "@/components/builder/builds/use-shown-build";
import { printingSelectorModalCode } from "@/components/card/PrintingSelectorModalSlot";
import { OpenDeckAccountSync } from "@/components/deck/OpenDeckAccountSync";
import { quickAddPaletteCode } from "@/components/search/QuickAddPaletteSlot";
import { useToastStore } from "@/hooks/useToast";
import type { DeckBuildPorts } from "@/lib/deck/builds/deck-build-use-cases";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import { deckCardOf } from "@/lib/deck/builds/build-deck";
import { buildView, cardsOfView } from "@/lib/deck/builds/build-view";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import { lookUpPastedList } from "@/lib/deck/import-printed-names";
import { useDeckStore } from "@/lib/deck/store";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { toScryfallLang } from "@/lib/scryfall/localized";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useUIStore } from "@/lib/ui/store";
import { aLegalityVerdict } from "@/test/builders/legality";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { noDeckPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders } from "@/test/render";
import BuilderPage from "./page";

const DECK_ID = "atraxa";
const PLAYER_ID = "player-1";
const PLAYER: Session = {
  user: { id: PLAYER_ID, name: "Player" },
  expires: "2099-01-01T00:00:00.000Z",
};
const REMORA = aScryfallCard({
  id: "00000000-0000-4000-8000-0000000000aa",
  name: "Mystic Remora",
  type_line: "Enchantment",
});

const row = (name: string, quantity = 1, typeLine = "Artifact") => ({
  notes: null,
  ...newDeckCard(name, {
    quantity,
    typeLine,
    scryfallId: `00000000-0000-4000-8000-${String(name.length).padStart(12, "0")}`,
  }),
  id: `row-${name}`,
  deckId: DECK_ID,
});
const MAIN = [
  row("Forest", 6, "Basic Land — Forest"),
  row("Rhystic Study"),
  row("Sol Ring"),
];

const api = createInMemoryDeckApi();
let builds: InMemoryDeckBuilds;

const lookUpList: DeckBuildPorts["lookUpList"] = (list, locale) =>
  lookUpPastedList(list, toScryfallLang(locale));

const ports = {
  get store() {
    return builds.store;
  },
  lookUpList,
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
  writeBudget: async () => ({ allowed: true, retryAfterMs: 0 }) as const,
  forgetSharePage: async () => undefined,
  listBudget: async () => ({ allowed: true, retryAfterMs: 0 }) as const,
  cardsBudget: async () => ({ allowed: true, retryAfterMs: 0 }) as const,
};

type Ids = { id: string; buildId: string };
const inDeck = ({ id }: Pick<Ids, "id">) => ({
  params: Promise.resolve({ id }),
});
const ofBuild = ({ id, buildId }: Ids) => ({
  params: Promise.resolve({ id, buildId }),
});
const CARDS_ROUTE = "/api/decks/:id/builds/:buildId/cards";
const REVIEW_ROUTE = "/api/decks/:id/builds/:buildId/review";
const PROMOTE_ROUTE = "/api/decks/:id/builds/:buildId/promote";
const MAKE_MAIN_ROUTE = "/api/decks/:id/builds/:buildId/make-main";

const server = setupMsw(
  http.get<Pick<Ids, "id">>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, inDeck(params))
  ),
  http.get<Pick<Ids, "id">>(
    "/api/decks/:id/build-cards",
    ({ request, params }) => listBuildCards(ports)(request, inDeck(params))
  ),
  http.post<Pick<Ids, "id">>("/api/decks/:id/builds", ({ request, params }) =>
    createBuild(ports)(request, inDeck(params))
  ),
  http.get<Ids>("/api/decks/:id/builds/:buildId", ({ request, params }) =>
    readBuild(ports)(request, ofBuild(params))
  ),
  http.patch<Ids>("/api/decks/:id/builds/:buildId", ({ request, params }) =>
    editBuild(ports)(request, ofBuild(params))
  ),
  http.delete<Ids>("/api/decks/:id/builds/:buildId", ({ request, params }) =>
    deleteBuild(ports)(request, ofBuild(params))
  ),
  http.patch<Ids>(CARDS_ROUTE, ({ request, params }) =>
    editBuildCardsRoute(ports)(request, ofBuild(params))
  ),
  http.post<Ids>(REVIEW_ROUTE, ({ request, params }) =>
    reviewBuildRoute({ ...ports, now: () => new Date() })(
      request,
      ofBuild(params)
    )
  ),
  http.post<Ids>(PROMOTE_ROUTE, ({ request, params }) =>
    promoteRoute({ ...ports, now: () => new Date() })(request, ofBuild(params))
  ),
  http.post<Ids>(MAKE_MAIN_ROUTE, ({ request, params }) =>
    makeMainRoute({ ...ports, now: () => new Date() })(request, ofBuild(params))
  ),
  http.get<{ id: string; snapshotId: string }>(
    "/api/decks/:id/snapshots/:snapshotId/cards",
    ({ request, params }) =>
      readSnapshotCards(ports)(request, { params: Promise.resolve(params) })
  ),
  http.post("/api/printings/resolve", () =>
    HttpResponse.json({ hasRule: false, printings: [] })
  ),
  http.post<never, { identifiers: { id?: string }[] }>(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      // A printing asked for by its id is legal; no card is known by its name.
      const { identifiers } = await request.json();
      const data = identifiers.flatMap(({ id }) =>
        id ? [aScryfallCard({ id, legalities: { commander: "legal" } })] : []
      );
      return HttpResponse.json({ data, not_found: [] });
    }
  ),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({ object: "error", status: 404 }, { status: 404 })
  ),
  ...deckApiHandlers(api),
  http.get("/api/decks/:id/legality", () =>
    HttpResponse.json(aLegalityVerdict())
  ),
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  )
);

beforeAll(async () => {
  await buildsDialogCode.load();
  await buildScreenCode.load();
  await quickAddPaletteCode.load();
  await buildBulkEditCode.load();
  await compareBuildsCode.load();
  await promoteCode.load();
  await makeMainCode.load();
  await printingSelectorModalCode.load();
});

beforeEach(() => {
  api.reset();
  api.seedDeck(emptyApiDeck(DECK_ID, "Atraxa counters"));
  builds = inMemoryDeckBuildStore({
    userId: PLAYER_ID,
    deckId: DECK_ID,
    name: "Atraxa counters",
    format: "commander",
    cards: MAIN,
  });
  localStorage.clear();
  window.history.replaceState(null, "", "/en/builder/atraxa");
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
  pageBuilds.entries.setState({}, true);
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
});

const openPage = (session: Session | null = PLAYER) =>
  renderPage(<BuilderPage />, session);

function renderPage(page: ReactElement, session: Session | null = PLAYER) {
  return renderWithProviders(inRouter(page, session ? DECK_ID : "guest"), {
    session,
  });
}

/** The page at a deck's address. */
function inRouter(page: ReactElement, deckId: string) {
  const router = {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  return (
    <AppRouterContext.Provider value={router}>
      <PathParamsContext.Provider value={{ locale: "en", deckId }}>
        {page}
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>
  );
}

const switcher = () =>
  screen.findByRole("button", {
    name: "Main build: see the builds of this deck",
  });
const banner = (name: string) =>
  screen.findByRole("heading", {
    level: 1,
    name: `You are editing the build “${name}”`,
  });

/** Opens the page, then a new build with the main build's cards. */
async function openNewBuild(name = "Table B2") {
  const user = userEvent.setup();
  openPage();
  await user.click(await switcher());
  const dialog = await screen.findByRole("dialog");
  await user.type(await within(dialog).findByLabelText("Name"), name);
  await user.click(
    within(dialog).getByRole("button", { name: "Create the build" })
  );
  await banner(name);
  return user;
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const storedBuild = async () => {
  const [whole] = await builds.store.readWhole(PLAYER_ID, [DECK_ID]);
  return whole?.builds[0]?.changes ?? null;
};
const storedChanges = async () => {
  const changes = await storedBuild();
  return (
    changes?.map(({ change }) =>
      change.target === "line"
        ? `${change.value?.quantity ?? 0} ${change.name}`
        : change.slot
    ) ?? null
  );
};

describe("creating a build", () => {
  it("opens it, says what it is, and keeps the main build's tools away", async () => {
    await openNewBuild();

    expect(
      screen.getByText(/The main build of Atraxa counters does not change/)
    ).toBeInTheDocument();
    expect(window.location.search).toBe("?build=table-b2");
    expect(screen.queryByRole("button", { name: "Export" })).toBeNull();
    expect(screen.getByText(/^Statistics, notes, export/)).toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent("You are editing");
  });

  it("names the cards of a pasted list it does not know, and creates nothing", async () => {
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());
    const dialog = await screen.findByRole("dialog");
    await user.type(await within(dialog).findByLabelText("Name"), "Budget");
    await user.click(within(dialog).getByLabelText("A list I paste"));
    await user.click(within(dialog).getByLabelText("Card list"));
    await user.paste("1 Sol Rign");
    await user.click(
      within(dialog).getByRole("button", { name: "Create the build" })
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Cards the site does not know: Sol Rign"
    );
    expect(within(dialog).getByLabelText("Card list")).toHaveValue(
      "1 Sol Rign"
    );
    expect(await storedChanges()).toBeNull();
  });

  it("asks for a name, and for a list", async () => {
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());
    const dialog = await screen.findByRole("dialog");
    const create = await within(dialog).findByRole("button", {
      name: "Create the build",
    });
    await user.click(create);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Give the build a name."
    );

    await user.type(within(dialog).getByLabelText("Name"), "Budget");
    await user.click(within(dialog).getByLabelText("A list I paste"));
    await user.click(create);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Paste a list of cards."
    );
  });

  it("says when the main build changed meanwhile, then creates from the new one", async () => {
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());
    const dialog = await screen.findByRole("dialog");
    await user.type(await within(dialog).findByLabelText("Name"), "Budget");
    builds.setCards(MAIN.slice(0, 2));
    const create = within(dialog).getByRole("button", {
      name: "Create the build",
    });
    await user.click(create);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "The main build changed in the meantime"
    );

    await user.click(create);
    await banner("Budget");
    expect(screen.queryByText("Sol Ring")).toBeNull();
  });
});

describe("editing a build", () => {
  it("marks what differs in words, stores it, and leaves the main build as it was", async () => {
    const user = await openNewBuild();

    await user.click(button("Remove one Forest"));
    expect(screen.getByText("Main build: 6 copies")).toBeInTheDocument();
    await user.click(button("Remove one Sol Ring"));
    expect(button("Remove one Forest")).toBeInTheDocument();
    expect(screen.getByText("Out of this build (1)")).toBeInTheDocument();
    // The button left with its line: the keyboard stays with the cards.
    await waitFor(() =>
      expect(document.activeElement).toHaveTextContent("Main deck (6)")
    );

    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual(["5 Forest", "0 Sol Ring"]);

    await user.click(button("Go to the main build"));
    await waitFor(async () => expect(await switcher()).toHaveFocus());
    expect(window.location.search).toBe("");
    expect(api.updateDeck).not.toHaveBeenCalled();
  });

  it("puts a card back, follows the main build again, and undoes", async () => {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await user.click(button("Remove one Sol Ring"));

    await user.click(screen.getByText("Out of this build (1)"));
    await user.click(button("Put Sol Ring back"));
    expect(button("Remove one Sol Ring")).toBeInTheDocument();
    await user.click(button("Forest: as in the main build"));
    expect(screen.queryByText("Main build: 6 copies")).toBeNull();

    await user.keyboard("{Control>}z{/Control}");
    expect(screen.getByText("Main build: 6 copies")).toBeInTheDocument();
    await user.click(button("Undo"));
    await user.click(button("Undo"));
    await user.click(button("Undo"));
    expect(button("Undo")).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByText(/Same cards as the main build/)
    ).toBeInTheDocument();
    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual([]);
  });

  it("adds a searched card to the build and says where it went", async () => {
    server.use(
      http.get("/api/cache/search", () =>
        HttpResponse.json({
          hit: true,
          data: { ...EMPTY_SEARCH_RESPONSE, total_cards: 1, data: [REMORA] },
        })
      )
    );
    const user = await openNewBuild();
    await user.click(button("Add a card"));
    const palette = await screen.findByRole("dialog", { name: "Quick add" });
    await user.type(within(palette).getByRole("combobox"), "remora");
    await within(palette).findByRole("option", { name: /Mystic Remora/ });
    await user.keyboard("{Enter}");

    expect(
      await within(palette).findByText(
        "Added Mystic Remora to the build “Table B2” (Main deck)."
      )
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(await screen.findByText("Added in this build")).toBeInTheDocument();
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["1 Mystic Remora"])
    );
  });

  it("shows only what differs when asked", async () => {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));

    await user.click(screen.getByRole("button", { name: "Differences only" }));

    expect(screen.getByText("Forest")).toBeInTheDocument();
    expect(screen.queryByText("Sol Ring")).toBeNull();
  });

  it("refuses a second copy in words, and changes nothing", async () => {
    const user = await openNewBuild();
    await user.click(button("Add one Sol Ring"));

    expect(useToastStore.getState().toasts).toMatchObject([
      { message: "The deck cannot have more copies of Sol Ring." },
    ]);
    expect(await storedChanges()).toEqual([]);
  });
});

/** Opens a line's menu and picks one of its actions. */
async function pick(user: UserEvent, name: string, action: string) {
  await user.click(button(`More actions for ${name}`));
  await user.click(await screen.findByRole("menuitem", { name: action }));
}

describe("changing a card of a build by hand", () => {
  it("moves its copies to another zone, in one step to undo", async () => {
    const user = await openNewBuild();

    await pick(user, "Sol Ring", "Move to: Sideboard");

    expect(
      await screen.findByRole("heading", { name: "Sideboard (1)" })
    ).toBeInTheDocument();
    // The button left with its line: the keyboard stays with the cards.
    await waitFor(() =>
      expect(document.activeElement).toHaveTextContent("Main deck (7)")
    );
    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual(["0 Sol Ring", "1 Sol Ring"]);

    await user.click(button("Undo"));
    expect(screen.queryByRole("heading", { name: /^Sideboard/ })).toBeNull();
    expect(
      screen.getByText(/Same cards as the main build/)
    ).toBeInTheDocument();
  });

  it("keeps the printing the player picks as their own choice", async () => {
    const neo = aScryfallCard({
      id: "00000000-0000-4000-8000-0000000000bb",
      name: "Sol Ring",
      set: "neo",
      set_name: "Neon Dynasty",
      type_line: "Artifact",
    });
    server.use(
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.json({
          ...EMPTY_SEARCH_RESPONSE,
          total_cards: 1,
          data: [neo],
        })
      )
    );
    const user = await openNewBuild();

    await pick(user, "Sol Ring", "Change printing");
    const selector = await screen.findByRole("dialog", { name: "Sol Ring" });
    await user.click(
      await within(selector).findByRole("button", {
        name: "Sol Ring — Neon Dynasty",
      })
    );

    expect(
      await screen.findByText("Another printing than the main build")
    ).toBeInTheDocument();
    await screen.findByText("All changes saved");
    expect(await storedBuild()).toMatchObject([
      { card: { scryfallId: neo.id, printingSource: "explicit" } },
    ]);
  });

  it("gives the build a commander of its own, then the main build's again", async () => {
    builds.setCards([
      ...MAIN,
      {
        ...row("Atraxa", 1, "Legendary Creature — Phyrexian"),
        isCommander: true,
        category: "commander",
      },
      row("Krenko", 1, "Legendary Creature — Goblin"),
    ]);
    const user = await openNewBuild();
    expect(screen.getByText("As in the main build")).toBeInTheDocument();

    await pick(user, "Krenko", "Make it the commander");
    expect(
      await screen.findByText("Different here. Main build: Atraxa")
    ).toBeInTheDocument();
    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual(["0 Krenko", "commander"]);

    await user.click(button("Commander: as in the main build"));
    expect(screen.queryByText(/^Different here/)).toBeNull();
    await user.click(button("Commander: leave empty"));
    expect(screen.getByText("None")).toBeInTheDocument();
  });

  it("offers nothing on a line to check", async () => {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await screen.findByText("All changes saved");
    builds.setCards([row("Forest", 9, "Basic Land — Forest")]);
    await user.click(button("Go to the main build"));
    showBuild(DECK_ID, "table-b2");
    await screen.findByText("To check: the main build changed");

    expect(
      screen.queryByRole("button", { name: "More actions for Forest" })
    ).toBeNull();
  });
});

describe("Bulk Edit on a build", () => {
  /** Opens the build's text and types this one over it. */
  async function type(user: UserEvent, text: string) {
    await user.click(button("Bulk Edit"));
    const dialog = await screen.findByRole("dialog", {
      name: "Bulk Edit: Table B2",
    });
    const field = within(dialog).getByRole("textbox", { name: "Decklist" });
    await user.clear(field);
    await user.click(field);
    await user.paste(text);
    return { dialog, field };
  }
  const saveList = (user: UserEvent, dialog: HTMLElement) =>
    user.click(within(dialog).getByRole("button", { name: "Save" }));
  const knowRemora = () =>
    server.use(
      http.post("*/cards/collection", () =>
        HttpResponse.json({ data: [REMORA], not_found: [] })
      )
    );

  it("saves the whole list in one request, that one undo takes back", async () => {
    knowRemora();
    const user = await openNewBuild();
    let requests = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "PATCH") requests += 1;
    });

    const { dialog } = await type(user, "5 Forest\n1 Mystic Remora");
    await saveList(user, dialog);

    expect(
      await within(dialog).findByText("Saved 2 cards successfully.")
    ).toBeInTheDocument();
    expect(requests).toBe(1);
    expect((await storedChanges())?.toSorted()).toEqual([
      "0 Rhystic Study",
      "0 Sol Ring",
      "1 Mystic Remora",
      "5 Forest",
    ]);
    await waitFor(() => expect(dialog).not.toBeInTheDocument());

    await user.click(button("Undo"));
    await waitFor(async () => expect(await storedChanges()).toEqual([]));
    expect(api.updateDeck).not.toHaveBeenCalled();
  });

  it("names what it does not know, keeps the text and changes nothing", async () => {
    const user = await openNewBuild();

    const { dialog, field } = await type(user, "6 Forest\n1 Sol Rign");
    await saveList(user, dialog);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Nothing was saved. No card found for: Sol Rign"
    );
    expect(field).toHaveValue("6 Forest\n1 Sol Rign");
    expect(await storedChanges()).toEqual([]);
  });

  it("says which card passes the copy limit", async () => {
    const user = await openNewBuild();

    const { dialog } = await type(user, "6 Forest\n2 Sol Ring");
    await saveList(user, dialog);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Nothing was saved. The deck cannot have more copies of Sol Ring."
    );
  });

  it("shows the list in the build, not saved yet, when the site does not answer", async () => {
    const user = await openNewBuild();
    server.use(http.patch(CARDS_ROUTE, () => HttpResponse.error()));

    const { dialog } = await type(user, "6 Forest");
    await saveList(user, dialog);

    expect(
      await screen.findByText(/^Your last changes to this build are not saved/)
    ).toBeInTheDocument();
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.getByText("Out of this build (2)")).toBeInTheDocument();
    server.resetHandlers();
    await user.click(button("Try again"));
    await waitFor(async () => expect(await storedChanges()).toHaveLength(2));
  });

  it("asks before saving over a main build that changed, and keeps its new cards", async () => {
    const user = await openNewBuild();
    const { dialog } = await type(user, "6 Forest\n1 Sol Ring");
    builds.setCards([...MAIN, row("Arcane Signet")]);
    await saveList(user, dialog);

    await screen.findByText(/^The main build changed in the meantime/);
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await user.click(button("Save my changes"));
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["0 Rhystic Study"])
    );
    expect(screen.getByText("Arcane Signet")).toBeInTheDocument();
  });

  it("keeps the text when the main build made the list impossible", async () => {
    knowRemora();
    const user = await openNewBuild();
    const { dialog, field } = await type(
      user,
      "6 Forest\n1 Rhystic Study\n1 Sol Ring\n1 Mystic Remora"
    );
    builds.setCards([
      ...MAIN,
      { ...row("Mystic Remora"), zone: "sideboard" as const },
    ]);
    await saveList(user, dialog);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Nothing was saved: this list is no longer possible"
    );
    expect(field).toHaveDisplayValue(/Mystic Remora/);
    expect(await storedChanges()).toEqual([]);
  });
});

describe("the last build viewed", () => {
  const visit = (address = "/en/builder/atraxa") => {
    window.history.replaceState(null, "", address);
    return openPage();
  };

  it("opens again with the deck, by its name and at its address", async () => {
    await openNewBuild();
    cleanup();

    visit();

    await banner("Table B2");
    await waitFor(() => expect(window.location.search).toBe("?build=table-b2"));
  });

  it.each([
    ["the button", () => userEvent.click(button("Go to the main build"))],
    [
      "the browser's Back",
      async () => {
        window.history.replaceState(null, "", "/en/builder/atraxa");
        window.dispatchEvent(new PopStateEvent("popstate"));
      },
    ],
  ])("is the main build after %s to it", async (_how, goBack) => {
    await openNewBuild();
    await goBack();
    await switcher();
    cleanup();

    visit();

    expect(await switcher()).toBeInTheDocument();
  });

  it("gives way to the main build once it is deleted, without a word", async () => {
    await openNewBuild();
    cleanup();
    pageBuilds.entries.setState({}, true);
    builds = inMemoryDeckBuildStore({
      userId: PLAYER_ID,
      deckId: DECK_ID,
      name: "Atraxa counters",
      format: "commander",
      cards: MAIN,
    });

    visit();

    expect(await switcher()).toBeInTheDocument();
    expect(screen.queryByText(/^This deck has no build/)).toBeNull();
    expect(localStorage.getItem("magic-ai-builder:last-builds:v1")).toBe("[]");
  });

  it("never changes what another tab of the deck is editing", async () => {
    const view = visit();
    await switcher();
    localStorage.setItem(
      "magic-ai-builder:last-builds:v1",
      JSON.stringify([{ deck: DECK_ID, build: "table-b2" }])
    );

    view.rerender(inRouter(<BuilderPage />, DECK_ID));

    expect(await switcher()).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("leaves a link that asks for something else to the main build", async () => {
    await openNewBuild();
    cleanup();

    visit("/en/builder/atraxa?add=Opt");

    expect(await switcher()).toBeInTheDocument();
  });

  it("is forgotten when the player signs out, for a computer others use", async () => {
    await openNewBuild();
    cleanup();
    renderPage(<OpenDeckAccountSync />, null);
    cleanup();

    visit();

    expect(await switcher()).toBeInTheDocument();
  });
});

describe("a build that is not saved", () => {
  it("keeps the edit, says why, and saves it when asked", async () => {
    const user = await openNewBuild();
    server.use(http.patch(CARDS_ROUTE, () => HttpResponse.error()));
    await user.click(button("Remove one Sol Ring"));

    expect(
      await screen.findByText(/^Your last changes to this build are not saved/)
    ).toBeInTheDocument();
    expect(screen.getByText("Not saved yet")).toBeInTheDocument();
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);

    server.resetHandlers();
    await user.click(button("Try again"));
    await screen.findByText("All changes saved");
    expect(await storedChanges()).toEqual(["0 Sol Ring"]);
  });

  it("tells a player who went back to the main build, and sends the edit to its build", async () => {
    const user = await openNewBuild();
    let isDown = true;
    server.use(
      http.patch<Ids>(CARDS_ROUTE, ({ request, params }) =>
        isDown
          ? HttpResponse.error()
          : editBuildCardsRoute(ports)(request, ofBuild(params))
      )
    );
    await user.click(button("Remove one Sol Ring"));
    await user.click(button("Go to the main build"));

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toMatchObject([
        { message: { key: "deck.sync.buildNotSaved" } },
      ])
    );
    isDown = false;
    window.dispatchEvent(new Event("online"));
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["0 Sol Ring"])
    );
  });

  it("asks what to do when the main build changed, and loses nothing", async () => {
    const user = await openNewBuild();
    builds.setCards([...MAIN, row("Arcane Signet")]);
    await user.click(button("Remove one Sol Ring"));

    expect(
      await screen.findByText(/^The main build changed in the meantime/)
    ).toBeInTheDocument();
    expect(screen.getByText("Arcane Signet")).toBeInTheDocument();
    expect(screen.getByText("Out of this build (1)")).toBeInTheDocument();
    expect(await storedChanges()).toEqual([]);

    await user.click(button("Save my changes"));
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["0 Sol Ring"])
    );
  });
});

describe("a change the main build overtook", () => {
  it("is shown apart, and dropped only once the player confirms", async () => {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await screen.findByText("All changes saved");
    builds.setCards([row("Forest", 9, "Basic Land — Forest")]);
    await user.click(button("Go to the main build"));
    showBuild(DECK_ID, "table-b2");

    expect(
      await screen.findByText(
        "Forest (Main deck). Your change: 5 copies. Main build now: 9 copies."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove one Forest" })
    ).toBeNull();

    await user.click(button("Forest: keep the main build’s"));
    await user.click(button("Drop my change"));
    await waitFor(async () => expect(await storedChanges()).toEqual([]));
    expect(button("Remove one Forest")).toBeInTheDocument();
  });
});

describe("the review of a build", () => {
  const forests = (quantity: number) =>
    row("Forest", quantity, "Basic Land — Forest");
  const said = () =>
    useToastStore.getState().toasts.map(({ message }) => message);

  /** The build has 5 Forests of 6 and no Sol Ring; the main build then has these cards. */
  async function openToReview(main: ReturnType<typeof row>[]) {
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await user.click(button("Remove one Sol Ring"));
    await screen.findByText("All changes saved");
    builds.setCards(main);
    await user.click(button("Go to the main build"));
    showBuild(DECK_ID, "table-b2");
    await banner("Table B2");
    return user;
  }
  const NINE = [forests(9), row("Rhystic Study"), row("Sol Ring")];

  it("comes first, keeps the player's own on a press, then lets them edit again", async () => {
    const user = await openToReview(NINE);
    await user.click(
      await screen.findByRole("button", { name: "Remove one Rhystic Study" })
    );
    await waitFor(() =>
      expect(said()).toEqual([
        "The main build changed on Forest. Choose under “To check” first.",
      ])
    );

    await user.click(button("Forest: keep mine"));
    await waitFor(() => expect(screen.queryByText("To check (1)")).toBeNull());
    expect(await storedChanges()).toEqual(["5 Forest", "0 Sol Ring"]);
    // The button left with its section: the keyboard goes to the next heading.
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute("data-focus-place")
    );

    await user.click(button("Remove one Rhystic Study"));
    await waitFor(async () =>
      expect(await storedChanges()).toEqual([
        "5 Forest",
        "0 Sol Ring",
        "0 Rhystic Study",
      ])
    );
  });

  it("takes another number of copies, typed and checked", async () => {
    const user = await openToReview(NINE);
    const open = await screen.findByRole("button", {
      name: "Forest: another number of copies",
    });
    await user.click(open);
    const field = screen.getByLabelText("Copies of Forest in this build");
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, "100{Enter}");
    expect(field).toHaveAccessibleDescription(
      "Type a whole number from 0 to 99."
    );
    await user.click(button("Cancel"));
    expect(open).toHaveFocus();

    await user.click(open);
    const again = screen.getByLabelText("Copies of Forest in this build");
    await user.clear(again);
    await user.type(again, "7{Enter}");
    await waitFor(async () =>
      expect(await storedChanges()).toEqual(["0 Sol Ring", "7 Forest"])
    );
  });

  it("changes nothing when a choice is not saved, and says so", async () => {
    server.use(http.post(REVIEW_ROUTE, () => HttpResponse.error()));
    const user = await openToReview(NINE);
    const keep = await screen.findByRole("button", {
      name: "Forest: keep mine",
    });
    await user.click(keep);

    expect(
      await screen.findByText(/^Your choice was not saved\. Check/)
    ).toBeInTheDocument();
    expect(keep).toHaveFocus();
    expect(screen.getByText("To check (1)")).toBeInTheDocument();
    expect(await storedChanges()).toEqual(["5 Forest", "0 Sol Ring"]);

    server.resetHandlers();
    await user.click(keep);
    await waitFor(() => expect(screen.queryByText("To check (1)")).toBeNull());
  });

  it("reads a card neither build has any more, so that keeping it loses nothing", async () => {
    const user = await openToReview([row("Rhystic Study")]);
    const lost = forests(5).scryfallId;
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.json({ data: [], not_found: [] })
      )
    );
    const keep = await screen.findByRole("button", {
      name: "Forest: keep mine",
    });
    await user.click(keep);
    expect(
      await screen.findByText(/Scryfall did not give the card/)
    ).toBeInTheDocument();
    expect(await storedChanges()).toHaveLength(2);

    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.json({
          data: [
            aScryfallCard({
              id: lost,
              name: "Forest",
              type_line: "Basic Land — Forest",
            }),
          ],
          not_found: [],
        })
      )
    );
    await user.click(keep);
    expect(await screen.findByText("Added in this build")).toBeInTheDocument();
    expect((await storedBuild())?.at(0)).toMatchObject({
      change: { name: "Forest", expected: null, value: { quantity: 5 } },
      card: { name: "Forest", scryfallId: lost },
    });
  });

  it("names what the main build has too by now", async () => {
    await openToReview([forests(5), row("Rhystic Study"), row("Sol Ring")]);

    expect(
      await screen.findByText("Now in the main build too (1)")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Forest (Main deck): 5 copies in both")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/· 1 difference from the main build|^1 difference/)
    ).toBeInTheDocument();
  });

  it("says in the list which build needs it, counting only what applies", async () => {
    const user = await openToReview(NINE);
    await user.click(button("Change build"));
    const dialog = await screen.findByRole("dialog");

    expect(
      await within(dialog).findByText("Needs review: 1 change to check")
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("1 difference from the main build")
    ).toBeInTheDocument();
  });

  it("shows what changed in the main build since the player marked it", async () => {
    const user = await openNewBuild();
    expect(
      screen.getByText(/^You have not marked this build as reviewed yet/)
    ).toBeInTheDocument();
    await user.click(button("Mark as reviewed"));
    expect(
      await screen.findByText(
        "The main build has not changed since your last review."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark as reviewed" })
    ).toBeNull();

    builds.setCards([...MAIN, row("Arcane Signet")]);
    await user.click(button("Go to the main build"));
    showBuild(DECK_ID, "table-b2");
    expect(
      await screen.findByText(
        "1 change in the main build since your last review."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("In (1)")).toBeInTheDocument();
    await user.click(button("Mark as reviewed"));
    expect(
      await screen.findByText(
        "The main build has not changed since your last review."
      )
    ).toBeInTheDocument();
  });

  it("is not over while a change waits", async () => {
    await openToReview(NINE);

    expect(
      await screen.findByText(
        "Choose under “To check” before you mark this build as reviewed."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark as reviewed" })
    ).toBeNull();
  });
});

describe("a change of the main build", () => {
  const notices = () =>
    useToastStore.getState().toasts.map(({ type, message }) => [type, message]);
  /** The main build on screen has these Forests. */
  const showForests = (quantity: number) =>
    useDeckStore.setState(({ decks }) => ({
      decks: {
        ...decks,
        [DECK_ID]: {
          ...decks[DECK_ID],
          cards: [
            deckCardOf(
              buildCardOf(row("Forest", quantity, "Basic Land — Forest")),
              "row-Forest"
            ),
          ],
        },
      },
    }));

  it("names the builds it moved once it is saved, and stays quiet otherwise", async () => {
    server.use(noDeckPrintingRule);
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await screen.findByText("All changes saved");
    showForests(6);
    await user.click(button("Go to the main build"));
    // The dialog's code watches the main build once it is up, which the open dialog proves.
    await user.click(await switcher());
    await screen.findByText("1 difference from the main build");
    await user.keyboard("{Escape}");

    useDeckStore.setState({ isSyncing: true });
    showForests(9);
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(notices()).toEqual([]);

    useDeckStore.setState({ isSyncing: false });
    await waitFor(
      () =>
        expect(notices()).toEqual([
          ["warning", "The main build changed. “Table B2”: 1 change to check."],
        ]),
      { timeout: 4_000 }
    );
  });
});

describe("comparing a build", () => {
  it("counts an edit that is still on its way, and gives the focus back", async () => {
    server.use(
      http.get("/api/decks/:id/snapshots", () => HttpResponse.json([]))
    );
    const user = await openNewBuild();
    await user.click(button("Remove one Forest"));
    await user.click(button("Compare"));

    const dialog = await screen.findByRole("dialog", {
      name: "Compare two lists of this deck",
    });
    expect(within(dialog).getByText("1 difference")).toBeInTheDocument();
    expect(within(dialog).getByText("6 before, 5 after")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(button("Compare")).toHaveFocus());
  });

  it("makes a build from a swap list, and says which lines do not fit", async () => {
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());
    const dialog = await screen.findByRole("dialog");
    await user.type(await within(dialog).findByLabelText("Name"), "Budget");
    await user.click(within(dialog).getByLabelText("A list I paste"));
    const list = within(dialog).getByLabelText("Card list");
    await user.click(list);
    await user.paste("OUT 7 Forest");
    const create = within(dialog).getByRole("button", {
      name: "Create the build",
    });
    await user.click(create);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /these lines of the swap list: OUT 7 Forest$/
    );

    await user.clear(list);
    await user.paste("OUT 2 Forest\nOUT 1 Sol Ring");
    await user.click(create);
    await banner("Budget");
    expect(await storedChanges()).toEqual(["4 Forest", "0 Sol Ring"]);
  });
});

describe("moving the main build from a build", () => {
  type Row = ReturnType<typeof row>;
  const FOREST = "Basic Land — Forest";

  /** Every build of the deck as stored: its name and what it holds, changes applied. */
  const storedLists = async () => {
    const [deck] = await builds.store.readWhole(PLAYER_ID, [DECK_ID]);
    const inWords = (cards: readonly { name: string; quantity: number }[]) =>
      cards.map(({ name, quantity }) => `${quantity} ${name}`).toSorted();
    const main = deck.main.cards.map(buildCardOf);
    return {
      main: inWords(main),
      ...Object.fromEntries(
        deck.builds.map(({ summary, changes }) => [
          summary.name,
          inWords(cardsOfView(buildView({ main, changes }))),
        ])
      ),
    };
  };
  const addBuild = async (name: string, cards: readonly Row[], main = MAIN) => {
    const created = await builds.store.create(
      { userId: PLAYER_ID, deckId: DECK_ID },
      {
        details: {
          name,
          description: null,
          targetBracket: null,
          manualBracket: null,
        },
        mainFingerprint: mainFingerprint(main),
        changes: changesBetween(main.map(buildCardOf), cards.map(buildCardOf)),
      }
    );
    expect(created.kind).toBe("created");
  };
  /** "Table B2" has 5 Forests and no Sol Ring; "Budget" has no Sol Ring but an Opt. */
  async function openTableB2() {
    await addBuild("Table B2", [
      row("Forest", 5, FOREST),
      row("Rhystic Study"),
    ]);
    await addBuild("Budget", [
      row("Forest", 6, FOREST),
      row("Rhystic Study"),
      row("Opt"),
    ]);
    window.history.replaceState(null, "", "/en/builder/atraxa?build=table-b2");
    const user = userEvent.setup();
    openPage();
    await banner("Table B2");
    return user;
  }
  const BEFORE = {
    main: ["1 Rhystic Study", "1 Sol Ring", "6 Forest"],
    "Table B2": ["1 Rhystic Study", "5 Forest"],
    Budget: ["1 Opt", "1 Rhystic Study", "6 Forest"],
  };
  const openPromote = async (user: UserEvent) => {
    await user.click(button("Promote to the main build"));
    return screen.findByRole("dialog", {
      name: "Promote changes to the main build",
    });
  };

  it("promotes the changes chosen, once the player has seen every build, and takes them back", async () => {
    const user = await openTableB2();
    const dialog = await openPromote(user);
    const preview = await within(dialog).findByRole("button", {
      name: "See what happens",
    });
    await user.click(preview);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Choose at least one change."
    );

    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "Forest (Main deck): 6 in the main build, 5 in this build",
      })
    );
    await user.click(preview);
    expect(
      within(dialog).getByRole("heading", {
        name: "What happens to each build",
      })
    ).toHaveFocus();
    expect(
      within(dialog).getByRole("heading", { name: "Budget" })
    ).toBeInTheDocument();
    expect(within(dialog).getAllByText("6 before, 5 after")).toHaveLength(2);
    expect(await storedLists()).toEqual(BEFORE);

    await user.click(button("Promote 1 change"));
    expect(
      await within(dialog).findByText(/^The main build has these changes now/)
    ).toBeInTheDocument();
    expect(await storedLists()).toEqual({
      ...BEFORE,
      main: ["1 Rhystic Study", "1 Sol Ring", "5 Forest"],
      Budget: ["1 Opt", "1 Rhystic Study", "5 Forest"],
    });
    expect(await storedChanges()).toEqual(["0 Sol Ring"]);

    await user.click(within(dialog).getByRole("button", { name: "Undo" }));
    expect(
      await within(dialog).findByText(/^The promotion is undone/)
    ).toBeInTheDocument();
    expect(await storedLists()).toEqual(BEFORE);
  });

  it("promotes nothing when another tab changed a build, and shows the preview of now", async () => {
    const user = await openTableB2();
    const dialog = await openPromote(user);
    await user.click(
      await within(dialog).findByRole("button", { name: "Choose all" })
    );
    await user.click(button("See what happens"));
    await addBuild("From another tab", [row("Forest", 6, FOREST)]);

    await user.click(button("Promote 2 changes"));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /^This deck changed in the meantime, so nothing was done/
    );
    expect(await storedLists()).toMatchObject(BEFORE);
    expect(
      within(dialog).getByRole("heading", { name: "From another tab" })
    ).toBeInTheDocument();

    await user.click(button("Promote 2 changes"));
    await within(dialog).findByText(/^The main build has these changes now/);
    expect(await storedLists()).toMatchObject({
      main: BEFORE["Table B2"],
      "Table B2": BEFORE["Table B2"],
    });
  });

  it("says why the main build cannot take a part of the changes", async () => {
    const legend = (name: string, zone: object) => ({
      ...row(name, 1, "Legendary Creature — Human"),
      ...zone,
    });
    const main = [legend("Atraxa", { isCommander: true }), ...MAIN];
    builds.setCards(main);
    await addBuild(
      "Table B2",
      [
        legend("Tymna the Weaver", { isCommander: true }),
        legend("Thrasios, Triton Hero", { isPartner: true }),
        ...MAIN,
      ],
      main
    );
    window.history.replaceState(null, "", "/en/builder/atraxa?build=table-b2");
    const user = userEvent.setup();
    openPage();
    await banner("Table B2");
    const dialog = await openPromote(user);
    await user.click(
      await within(dialog).findByRole("checkbox", { name: /^Partner/ })
    );
    await user.click(button("See what happens"));

    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      /^The main build cannot take these changes\. .*Thrasios/
    );
    expect(
      within(dialog).queryByRole("button", { name: /^Promote/ })
    ).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: "Back" }));
    expect(
      within(dialog).getByRole("checkbox", { name: /^Partner/ })
    ).toBeChecked();
  });

  it("does not take back a promotion the deck has moved on from, and says where the old list is", async () => {
    const user = await openTableB2();
    const dialog = await openPromote(user);
    await user.click(
      await within(dialog).findByRole("button", { name: "Choose all" })
    );
    await user.click(button("See what happens"));
    await user.click(button("Promote 2 changes"));
    await within(dialog).findByText(/^The main build has these changes now/);
    builds.setCards([row("Rhystic Study")]);

    await user.click(
      await within(dialog).findByRole("button", { name: "Undo" })
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /^This deck changed since/
    );
    expect(within(dialog).queryByRole("button", { name: "Undo" })).toBeNull();
    expect(await storedLists()).toMatchObject({ main: ["1 Rhystic Study"] });
  });

  it("waits for the edits of the build that are not saved", async () => {
    const user = await openTableB2();
    server.use(http.patch(CARDS_ROUTE, () => HttpResponse.error()));
    await user.click(button("Remove one Rhystic Study"));
    await screen.findByText("Not saved yet");
    const dialog = await openPromote(user);

    expect(
      within(dialog).getByText(/^Your last changes to this build are not saved/)
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
  });

  it("says when the lists cannot be read or the move gets no answer, and tries again", async () => {
    server.use(
      http.get("/api/decks/:id/build-cards", () => HttpResponse.error())
    );
    const user = await openTableB2();
    await user.click(button("Make this the main build"));
    const dialog = await screen.findByRole("dialog", { name: /^Make/ });
    const retry = await within(dialog).findByRole("button", {
      name: "Try again",
    });
    server.resetHandlers();
    server.use(http.post(MAKE_MAIN_ROUTE, () => HttpResponse.error()));
    await user.click(retry);
    const confirm = await within(dialog).findByRole("button", {
      name: "Make it the main build",
    });
    await user.click(confirm);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "The site did not answer. Check your connection and try again."
    );
    expect(await storedLists()).toEqual(BEFORE);

    server.resetHandlers();
    await user.click(confirm);
    await within(dialog).findByText(/^“Table B2” is now the main build/);
  });

  it("asks for the review of the build first", async () => {
    const user = await openTableB2();
    builds.setCards([row("Forest", 9, FOREST), row("Rhystic Study")]);
    const dialog = await openPromote(user);

    expect(
      await within(dialog).findByText(
        /^The main build changed on some cards of this build/
      )
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
  });

  it("makes a build the main one, and leaves every list as it was", async () => {
    const user = await openTableB2();
    await user.click(button("Make this the main build"));
    const dialog = await screen.findByRole("dialog", {
      name: "Make “Table B2” the main build?",
    });
    expect(
      await within(dialog).findByText(/named “Previous main build”/)
    ).toBeInTheDocument();
    await user.click(button("Make it the main build"));

    await within(dialog).findByText(/^“Table B2” is now the main build/);
    expect(await storedLists()).toEqual({
      main: BEFORE["Table B2"],
      "Table B2": BEFORE["Table B2"],
      Budget: BEFORE.Budget,
      "Previous main build": BEFORE.main,
    });

    await user.click(button("Go to the main build"));
    expect(await switcher()).toBeInTheDocument();
  });

  it("names the build to review before it becomes the main build", async () => {
    const user = await openTableB2();
    const main = [
      row("Forest", 6, FOREST),
      row("Rhystic Study"),
      { ...row("Sol Ring"), scryfallId: "another-printing" },
    ];
    builds.setCards(main);
    await user.click(button("Make this the main build"));
    const dialog = await screen.findByRole("dialog", { name: /^Make/ });

    expect(
      await within(dialog).findByText(/on some cards of Table B2/)
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", { name: "Make it the main build" })
    ).toBeNull();
  });
});

describe("the list of builds", () => {
  it("renames a build and deletes the one on screen, back on the main build", async () => {
    const user = await openNewBuild();
    await user.click(button("Change build"));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      await within(dialog).findByRole("button", { name: "Rename Table B2" })
    );
    const field = within(dialog).getByLabelText("New name of Table B2");
    await user.clear(field);
    await user.type(field, "Shop night{Enter}");
    await user.click(
      await within(dialog).findByRole("button", { name: "Delete Shop night" })
    );
    await user.click(
      await screen.findByRole("button", { name: "Delete the build" })
    );

    expect(await switcher()).toBeInTheDocument();
    expect(window.location.search).toBe("");
    expect(await storedChanges()).toBeNull();
  });

  it("says when the builds cannot be read, and the deck goes on", async () => {
    server.use(
      http.get("/api/decks/:id/builds", () =>
        HttpResponse.json({ error: "Internal error" }, { status: 500 })
      )
    );
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());

    expect(
      await screen.findByText(/^The builds could not be loaded/)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create the build" })
    ).toBeNull();
  });
});

describe("where the button is", () => {
  it("leaves the title bar to the deck's name and its actions", async () => {
    openPage();
    const title = await screen.findByRole("heading", {
      level: 1,
      name: "Atraxa counters",
    });

    expect(title.parentElement).not.toContainElement(await switcher());
  });

  it("is there before the session is known, so that nothing moves once it is", async () => {
    renderPage(
      <SessionContext.Provider
        value={{ data: null, status: "loading", update: async () => null }}
      >
        <BuilderPage />
      </SessionContext.Provider>
    );

    expect(await switcher()).toBeInTheDocument();
  });
});

describe("a session that ended", () => {
  it("is named in the list of builds", async () => {
    server.use(
      http.get("/api/decks/:id/builds", () =>
        HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
      )
    );
    const user = userEvent.setup();
    openPage();
    await user.click(await switcher());

    expect(await screen.findByText(/^You are signed out/)).toBeInTheDocument();
  });
});

describe("who has builds", () => {
  it("shows no build control to a guest, even at a build's address", async () => {
    window.history.replaceState(null, "", "/en/builder/guest?build=table-b2");
    openPage(null);

    await screen.findAllByRole("button");
    expect(screen.queryByRole("button", { name: /Main build/ })).toBeNull();
    expect(screen.queryByText(/You are editing the build/)).toBeNull();
  });

  it("says when the address names no build of the deck", async () => {
    window.history.replaceState(null, "", "/en/builder/atraxa?build=nowhere");
    openPage();

    expect(
      await screen.findByText(/^This deck has no build at this address/)
    ).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(button("Go to the main build"));
    expect(await switcher()).toBeInTheDocument();
  });
});
