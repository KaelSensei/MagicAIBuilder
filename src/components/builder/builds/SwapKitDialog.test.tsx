/**
 * The swap kit, the swap sheets and the switch list (I-55 7.4, 7.5): what the player reads, copies,
 * downloads and prints before a game night.
 *
 * Sociable: the list of builds, its dialog and the clients. The build routes are the real handlers
 * on the in-memory build store. The clipboard, the file link and the printer are doubles.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  listBuildCards,
  listBuilds,
  readBuild,
} from "@/app/api/decks/[id]/builds/builds-handler";
import {
  buildCardOf,
  changesBetween,
  type BuildCard,
} from "@/lib/deck/builds/build-rows";
import { mainFingerprint } from "@/lib/deck/builds/main-fingerprint";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { useDeckStore } from "@/lib/deck/store";
import { createEmptyDeck } from "@/lib/deck/store-factories";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { BuildsDialog } from "./BuildsDialog";
import { pageBuilds } from "./builds-on-page";
import { swapKitCode } from "./SwapKitSlot";

const DECK = { userId: "player-1", deckId: "atraxa" };
const card = (
  name: string,
  quantity = 1,
  over: Partial<NewDeckCard> = {}
): NewDeckCard =>
  newDeckCard(name, { quantity, scryfallId: `id-${name}`, ...over });
const leader = (name: string) =>
  card(name, 1, { isCommander: true, category: "commander" });
const read = (cards: readonly NewDeckCard[]): BuildCard[] =>
  cards.map(buildCardOf);
const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((row, index) => ({
    notes: null,
    ...row,
    id: `row-${index}`,
    deckId: DECK.deckId,
  }));

const STUDY = card("Rhystic Study");
const REMORA = card("Mystic Remora");
const RING = card("Sol Ring");
const MAIN = [leader("Atraxa"), card("Forest", 6), STUDY, RING];
const TABLE_B2 = [leader("Kenrith"), card("Forest", 8), REMORA, RING];
const BUDGET = [
  leader("Atraxa"),
  card("Forest", 7),
  REMORA,
  card("Sol Ring", 1, { zone: "sideboard" }),
];

let builds: InMemoryDeckBuilds;
let files: { readonly name: string; readonly file: Blob }[];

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
};
const server = setupMsw(
  http.get<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get<{ id: string }>(
    "/api/decks/:id/build-cards",
    ({ request, params }) =>
      listBuildCards(ports)(request, { params: Promise.resolve(params) })
  ),
  // No card has a French printing here.
  http.get("/api/cache/search", () => HttpResponse.json(EMPTY_SEARCH_RESPONSE)),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json(EMPTY_SEARCH_RESPONSE)
  ),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ data: [], not_found: [] })
  )
);

const deckWith = (main: readonly NewDeckCard[]) =>
  inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    cards: stored(main),
  });

/** A build made against `base`: a main build that moved since leaves changes to check. */
async function addBuild(
  name: string,
  wanted: readonly NewDeckCard[],
  main: readonly NewDeckCard[] = MAIN,
  base: readonly NewDeckCard[] = main
) {
  await builds.store.create(DECK, {
    details: {
      name,
      description: null,
      targetBracket: null,
      manualBracket: null,
    },
    changes: changesBetween(read(base), read(wanted)),
    mainFingerprint: mainFingerprint(stored(main)),
  });
}

async function idOf(name: string): Promise<string> {
  const [whole] = await builds.store.readWhole(DECK.userId, [DECK.deckId]);
  const found = whole?.builds.find(({ summary }) => summary.name === name);
  if (!found) throw new Error(`No build ${name}`);
  return found.summary.id;
}

const markSeparate = async (name: string) =>
  builds.store.edit(
    { ...DECK, buildId: await idOf(name) },
    { assembledSeparately: true }
  );

const showBuilds = (shownSlug: string | null = null) =>
  renderWithProviders(
    <BuildsDialog
      deckId={DECK.deckId}
      shownSlug={shownSlug}
      open
      onClose={() => undefined}
    />
  );

async function openKit(shownSlug: string | null = null) {
  const user = userEvent.setup();
  showBuilds(shownSlug);
  await user.click(await screen.findByRole("button", { name: "Swap kit" }));
  const kit = await screen.findByRole("dialog", {
    name: "Swap kit and switch lists",
  });
  await waitFor(() =>
    expect(within(kit).queryByText(/^Loading the cards/)).toBeNull()
  );
  return { user, kit };
}

/** The lines under a heading, anywhere in `from`. */
const linesUnder = (from: HTMLElement, title: string) => {
  const section = within(from)
    .getByRole("heading", { name: title })
    .closest("section");
  return section
    ? within(section)
        .getAllByRole("listitem")
        .map((line) => line.textContent)
    : [];
};
const region = (from: HTMLElement, name: string) =>
  within(from).getByRole("region", { name });
/** jsdom's Blob has no `text()`. */
const textOf = (file: Blob = new Blob()) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(file);
  });

/** What reached the printer, as pages: jsdom has no print dialog. */
function catchPrints(): Document[] {
  const printed: Document[] = [];
  const append = document.body.append.bind(document.body);
  vi.spyOn(document.body, "append").mockImplementation((...nodes) => {
    append(...nodes);
    for (const node of nodes) {
      if (!(node instanceof HTMLIFrameElement) || !node.contentWindow) continue;
      node.contentWindow.focus = () => undefined;
      node.contentWindow.print = () => {
        if (node.contentDocument) printed.push(node.contentDocument);
      };
    }
  });
  return printed;
}
const titlesOf = (page: Document | undefined, selector: string) =>
  [...(page?.querySelectorAll(selector) ?? [])].map(
    (title) => title.textContent
  );

beforeAll(async () => {
  await swapKitCode.load();
});

beforeEach(() => {
  builds = deckWith(MAIN);
  pageBuilds.entries.setState({}, true);
  useDeckStore.setState({
    decks: { [DECK.deckId]: createEmptyDeck(DECK.deckId, "Atraxa counters") },
  });
  files = [];
  // jsdom has no object URLs and follows no download.
  URL.createObjectURL = (file) => {
    if (file instanceof Blob) files.push({ name: "", file });
    return "blob:test";
  };
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    files = files.map(({ file }) => ({ name: this.download, file }));
  });
  return () => {
    vi.restoreAllMocks();
  };
});

describe("the swap kit", () => {
  it("is not offered for a deck without a build", async () => {
    showBuilds();
    await screen.findByText(/^This deck has no build yet/);

    expect(screen.queryByRole("button", { name: "Swap kit" })).toBeNull();
  });

  it("lists the cards the builds need beside the main build, once each", async () => {
    await addBuild("Table B2", TABLE_B2);
    await addBuild("Budget", BUDGET);
    const { kit } = await openKit();

    expect(linesUnder(kit, "Cards to carry (4)")).toEqual([
      "1 KenrithCommander · for Table B2",
      "2 Forestfor Table B2, Budget",
      "1 Mystic Remorafor Table B2, Budget",
    ]);
  });

  it("follows the builds the player chooses, and says so when they choose none", async () => {
    await addBuild("Table B2", TABLE_B2);
    await addBuild("Budget", BUDGET);
    const { kit, user } = await openKit();

    await user.click(within(kit).getByRole("checkbox", { name: "Table B2" }));
    expect(linesUnder(kit, "Cards to carry (2)")).toEqual([
      "1 Forestfor Budget",
      "1 Mystic Remorafor Budget",
    ]);

    await user.click(within(kit).getByRole("checkbox", { name: "Budget" }));
    expect(
      within(kit).getByText("Choose at least one build to see its cards.")
    ).toBeInTheDocument();
    expect(
      within(kit).queryByRole("heading", { name: /^Cards to/ })
    ).toBeNull();
  });

  it("has a sheet for each build, the command zone first", async () => {
    await addBuild("Table B2", TABLE_B2);
    await addBuild("Budget", BUDGET);
    await addBuild("Twin", MAIN);
    const { kit, user } = await openKit();
    const sheets = region(kit, "Swap sheets");

    expect(
      within(sheets).getByText("same cards as the main build")
    ).toBeInTheDocument();
    await user.click(within(sheets).getByText("2 out, 4 in"));
    const sheet = region(sheets, "From Main build to Table B2");
    expect(linesUnder(sheet, "Take out (2)")).toEqual([
      "1 AtraxaCommander",
      "1 Rhystic Study",
    ]);
    expect(linesUnder(sheet, "Put in (4)")).toEqual([
      "1 KenrithCommander",
      "2 Forest",
      "1 Mystic Remora",
    ]);
    await user.click(within(sheets).getByText("1 out, 2 in · 1 to move"));
    expect(
      linesUnder(region(sheets, "From Main build to Budget"), "Move (1)")
    ).toEqual(["1 Sol RingMain deck, then Sideboard"]);
  });

  it("says when the main build already has every card", async () => {
    await addBuild("Smaller", [leader("Atraxa"), card("Forest", 4), RING]);
    const { kit } = await openKit();

    expect(
      within(kit).getByText(/^Nothing to carry: the main build already/)
    ).toBeInTheDocument();
  });

  it("carries another printing, and says on the sheet which is whose", async () => {
    await addBuild("Bling", [
      ...MAIN.slice(0, 3),
      card("Sol Ring", 1, { scryfallId: "id-foil" }),
    ]);
    const { kit, user } = await openKit();

    expect(linesUnder(kit, "Cards to carry (1)")).toEqual([
      "1 Sol Ringanother printing than the main build’s · for Bling",
    ]);
    await user.click(within(kit).getByText("1 out, 1 in"));
    const sheet = region(
      region(kit, "Swap sheets"),
      "From Main build to Bling"
    );
    expect(linesUnder(sheet, "Take out (1)")).toEqual([
      "1 Sol Ringthe printing of Main build",
    ]);
    expect(linesUnder(sheet, "Put in (1)")).toEqual([
      "1 Sol Ringthe printing of Bling",
    ]);
  });

  it("leaves out a build assembled separately, and says to carry it whole", async () => {
    await addBuild("Table B2", TABLE_B2);
    await addBuild("Paper", BUDGET);
    await markSeparate("Paper");
    const { kit } = await openKit();

    expect(
      within(kit).getByText(/^Paper is assembled separately: carry it whole/)
    ).toBeInTheDocument();
    expect(within(kit).queryByRole("checkbox", { name: "Paper" })).toBeNull();
    expect(within(kit).queryByRole("option", { name: "Paper" })).toBeNull();
    expect(linesUnder(kit, "Cards to carry (4)")[1]).toBe(
      "2 Forestfor Table B2"
    );
  });

  it("has nothing to choose when every build is assembled separately", async () => {
    await addBuild("Paper", BUDGET);
    await markSeparate("Paper");
    const { kit } = await openKit();

    expect(within(kit).getByText(/^Paper is assembled/)).toBeInTheDocument();
    expect(within(kit).queryByRole("combobox")).toBeNull();
    expect(within(kit).queryByRole("checkbox")).toBeNull();
  });

  it("has the main build's cards where a change waits for a review, and says so", async () => {
    // The main build went from 6 Forests to 9 after the build asked for 8.
    const now = [leader("Atraxa"), card("Forest", 9), STUDY, RING];
    builds = deckWith(now);
    await addBuild("Table B2", TABLE_B2, now, MAIN);
    const { kit } = await openKit();

    expect(linesUnder(kit, "Cards to carry (2)")).toEqual([
      "1 KenrithCommander · for Table B2",
      "1 Mystic Remorafor Table B2",
    ]);
    const [waiting] = within(kit).getAllByRole("heading", {
      name: "To check in Table B2 (1)",
    });
    expect(waiting?.closest("section")).toHaveTextContent(
      "Forest (Main deck). Your change: 8 copies. Main build now: 9 copies."
    );
  });

  it("is copied as text and downloaded as a CSV", async () => {
    await addBuild("Table B2", TABLE_B2);
    const { kit, user } = await openKit();
    const writeText = vi.fn(async () => undefined);
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(
      Object.assign(Object.create(navigator.clipboard), { writeText })
    );
    const section = region(kit, "Cards to carry (4)");

    await user.click(
      within(section).getByRole("button", { name: "Copy the kit" })
    );
    expect(writeText).toHaveBeenCalledWith(
      "1 Kenrith\n2 Forest\n1 Mystic Remora"
    );

    await user.click(
      within(section).getByRole("button", { name: "Download as CSV" })
    );
    expect(files).toHaveLength(1);
    expect(files[0]?.name).toBe("Atraxa-counters-swap-kit.csv");
    expect(await textOf(files[0]?.file)).toContain('"Forest",2,"Table B2"');
  });

  it("is printed with the sheet of each build that differs", async () => {
    await addBuild("Table B2", TABLE_B2);
    await addBuild("Twin", MAIN);
    const printed = catchPrints();
    const { kit, user } = await openKit();

    await user.click(
      within(kit).getByRole("button", {
        name: "Print the kit and its swap sheets",
      })
    );

    expect(printed).toHaveLength(1);
    const [page] = printed;
    expect(page?.documentElement.lang).toBe("en");
    expect(titlesOf(page, "h1, h2, h3")).toEqual([
      "Atraxa counters",
      "Swap kit: Table B2 and Twin",
      "Cards to carry (4)",
      "Atraxa counters",
      "From Main build to Table B2",
      "Take out (2)",
      "Put in (4)",
    ]);
    expect(page?.querySelector("li")).toHaveTextContent(
      "1 Kenrith (Commander · for Table B2)"
    );
    expect(page?.querySelector("header p")?.textContent).toMatch(/\b20\d\d$/);
  });
});

describe("the switch list", () => {
  it("goes from one build to another, and starts with the build on screen", async () => {
    await addBuild("Table B2", TABLE_B2);
    await addBuild("Budget", BUDGET);
    const { kit, user } = await openKit("budget");
    const list = region(kit, "Switch list");
    const from = within(list).getByLabelText("From");
    const to = within(list).getByLabelText("To");
    expect(from).toHaveDisplayValue("Main build");
    expect(to).toHaveDisplayValue("Budget");

    await user.selectOptions(from, "Table B2");
    expect(linesUnder(list, "Take out (2)")).toEqual([
      "1 KenrithCommander",
      "1 Forest",
    ]);
    expect(linesUnder(list, "Put in (1)")).toEqual(["1 AtraxaCommander"]);

    await user.selectOptions(to, "Main build");
    expect(linesUnder(list, "Put in (2)")).toEqual([
      "1 AtraxaCommander",
      "1 Rhystic Study",
    ]);
  });

  it("asks for two different builds, and says when two have the same cards", async () => {
    await addBuild("Twin", MAIN);
    const { kit, user } = await openKit();
    const list = region(kit, "Switch list");
    expect(
      within(list).getByText(/^These two builds play the same cards/)
    ).toBeInTheDocument();
    expect(
      within(list).getByRole("button", { name: "Print the switch list" })
    ).toHaveAttribute("aria-disabled", "true");

    await user.selectOptions(within(list).getByLabelText("To"), "Main build");
    expect(
      within(list).getByText("Choose two different builds.")
    ).toBeInTheDocument();
  });

  it("is printed alone", async () => {
    await addBuild("Table B2", TABLE_B2);
    const printed = catchPrints();
    const { kit, user } = await openKit();

    await user.click(
      within(kit).getByRole("button", { name: "Print the switch list" })
    );

    expect(titlesOf(printed[0], "h2")).toEqual(["From Main build to Table B2"]);
  });
});

describe("the builds the kit is made from", () => {
  it("are read again when the player comes back from another tab", async () => {
    await addBuild("Table B2", TABLE_B2);
    await addBuild("Budget", BUDGET);
    const { kit, user } = await openKit();
    const list = region(kit, "Switch list");
    await user.selectOptions(within(list).getByLabelText("To"), "Budget");
    await builds.store.remove({ ...DECK, buildId: await idOf("Budget") });

    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));

    expect(
      await within(list).findByText(/^A build you chose no longer exists/)
    ).toBeInTheDocument();
    expect(within(kit).queryByRole("checkbox", { name: "Budget" })).toBeNull();
    expect(linesUnder(kit, "Cards to carry (4)")[1]).toBe(
      "2 Forestfor Table B2"
    );
  });

  it("say why they cannot be read, and can be asked for again", async () => {
    await addBuild("Table B2", TABLE_B2);
    showBuilds();
    const open = await screen.findByRole("button", { name: "Swap kit" });
    // The list of builds has read its own cards by then.
    await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
    server.use(
      http.get(
        "/api/decks/:id/builds",
        () => HttpResponse.json({ error: "Internal error" }, { status: 500 }),
        { once: true }
      )
    );
    await userEvent.click(open);
    const kit = await screen.findByRole("dialog", {
      name: "Swap kit and switch lists",
    });
    await userEvent.click(
      await within(kit).findByRole("button", { name: "Try again" })
    );

    expect(
      await within(kit).findByRole("heading", { name: "Cards to carry (4)" })
    ).toBeInTheDocument();
  });

  it("are named when the last edits made here could not be saved", async () => {
    await addBuild("Table B2", TABLE_B2);
    server.use(
      http.get<{ id: string; buildId: string }>(
        "/api/decks/:id/builds/:buildId",
        ({ request, params }) =>
          readBuild(ports)(request, { params: Promise.resolve(params) })
      ),
      http.patch(
        "/api/decks/:id/builds/:buildId/cards",
        () => new HttpResponse(null, { status: 500 })
      )
    );
    const address = { deckId: DECK.deckId, slug: "table-b2" };
    await pageBuilds.open(address);
    pageBuilds.edit(address, {
      kind: "setLine",
      name: "Forest",
      zone: "main",
      quantity: 7,
      card: null,
    });
    const { kit } = await openKit("table-b2");

    expect(
      within(kit).getByText(/^Your last changes to Table B2 are not saved yet/)
    ).toBeInTheDocument();
    expect(linesUnder(kit, "Cards to carry (4)")[1]).toBe(
      "2 Forestfor Table B2"
    );
  });

  it("are worded in French", async () => {
    await addBuild("Table B2", TABLE_B2);
    renderWithProviders(
      <BuildsDialog
        deckId={DECK.deckId}
        shownSlug={null}
        open
        onClose={() => undefined}
      />,
      { locale: "fr" }
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Kit d’échange" })
    );
    const kit = await screen.findByRole("dialog", {
      name: "Kit d’échange et listes de passage",
    });

    expect(
      await within(kit).findByText("2 à retirer, 4 à ajouter")
    ).toBeInTheDocument();
    expect(linesUnder(kit, "Cartes à emporter (4)")[0]).toBe(
      "1 KenrithCommandant · pour Table B2"
    );
  });
});
