/**
 * Comparing two lists of a deck (I-55 3.6 to 3.8): what the player reads, copies and downloads.
 *
 * Sociable: the dialog, the page's build editor and the clients; the build and version routes are
 * the real handlers on the in-memory build store. The clipboard and the file link are doubles.
 */
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  listBuilds,
  readBuild,
} from "@/app/api/decks/[id]/builds/builds-handler";
import { readSnapshotCards } from "@/app/api/decks/[id]/snapshots/[snapshotId]/cards/snapshot-cards-handler";
import type { EditableBuild } from "@/lib/deck/builds/build-edit";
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
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { pageBuilds } from "./builds-on-page";
import { CompareBuildsDialog } from "./CompareBuildsDialog";

const DECK = { userId: "player-1", deckId: "atraxa" };
const card = (
  name: string,
  quantity = 1,
  over: Partial<NewDeckCard> = {}
): NewDeckCard =>
  newDeckCard(name, { quantity, scryfallId: `id-${name}`, ...over });
const FOREST = card("Forest", 6);
const STUDY = card("Rhystic Study", 1, { isGameChanger: true });
const RING = card("Sol Ring");
const REMORA = card("Mystic Remora");
const MAIN = [FOREST, STUDY, RING];
const read = (cards: readonly NewDeckCard[]): BuildCard[] =>
  cards.map(buildCardOf);
const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((row, index) => ({
    notes: null,
    ...row,
    id: `row-${index}`,
    deckId: DECK.deckId,
  }));

let builds: InMemoryDeckBuilds;
/** What the page gave the player to save. */
let files: { readonly name: string; readonly file: Blob }[];
let versions: readonly { readonly id: string; readonly name: string }[];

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
};

const server = setupMsw(
  http.get<{ id: string }>("/api/decks/:id/builds", ({ request, params }) =>
    listBuilds(ports)(request, { params: Promise.resolve(params) })
  ),
  http.get<{ id: string; buildId: string }>(
    "/api/decks/:id/builds/:buildId",
    ({ request, params }) =>
      readBuild(ports)(request, { params: Promise.resolve(params) })
  ),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ data: [], not_found: [] })
  ),
  http.get("/api/decks/:id/snapshots", () =>
    HttpResponse.json(
      versions.map((version) => ({
        ...version,
        commander: null,
        cardCount: 1,
        createdAt: "2026-12-01T12:00:00.000Z",
      }))
    )
  ),
  http.get<{ id: string; snapshotId: string }>(
    "/api/decks/:id/snapshots/:snapshotId/cards",
    ({ request, params }) =>
      readSnapshotCards(ports)(request, { params: Promise.resolve(params) })
  )
);

async function addBuild(name: string, wanted: readonly NewDeckCard[]) {
  const details = {
    name,
    description: null,
    targetBracket: null,
    manualBracket: null,
  };
  await builds.store.create(DECK, {
    details,
    changes: changesBetween(read(MAIN), read(wanted)),
    mainFingerprint: mainFingerprint(stored(MAIN)),
  });
}

/** Opens the comparison from the build “Table B2”. */
function open(
  wanted: readonly NewDeckCard[],
  mainNow: readonly NewDeckCard[] = MAIN
) {
  const cards: EditableBuild = {
    format: "commander",
    main: read(mainNow),
    changes: changesBetween(read(MAIN), read(wanted)),
  };
  const user = userEvent.setup();
  renderWithProviders(
    <CompareBuildsDialog
      address={{ deckId: DECK.deckId, slug: "table-b2" }}
      name="Table B2"
      cards={cards}
      open
      onClose={() => undefined}
    />
  );
  return user;
}

/** The lines under a group's heading. */
const group = (title: string) => {
  const section = screen
    .getByRole("heading", { level: 3, name: title })
    .closest("section");
  return section
    ? within(section)
        .getAllByRole("listitem")
        .map((line) => line.textContent)
    : [];
};
const button = (name: string) => screen.getByRole("button", { name });
/** jsdom's Blob has no `text()`. */
const textOf = (file: Blob = new Blob()) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(file);
  });
const withClipboard = (writeText: () => Promise<void>) => {
  const clipboard = { writeText: vi.fn(writeText) };
  vi.spyOn(navigator, "clipboard", "get").mockReturnValue(
    Object.assign(Object.create(navigator.clipboard), clipboard)
  );
  return clipboard.writeText;
};

beforeEach(() => {
  builds = inMemoryDeckBuildStore({
    ...DECK,
    name: "Atraxa counters",
    format: "commander",
    cards: stored(MAIN),
  });
  versions = [];
  pageBuilds.entries.setState({}, true);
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

describe("the differences of a build", () => {
  it("are grouped, with the count of each, their zones and their copies", () => {
    open([
      card("Forest", 5),
      card("Sol Ring", 1, { zone: "sideboard" }),
      REMORA,
      card("Atraxa", 1, { isCommander: true, category: "commander" }),
    ]);

    expect(screen.getByText("5 differences")).toBeInTheDocument();
    expect(group("Out (1)")).toEqual(["1 Rhystic StudyGame Changer"]);
    expect(group("In (1)")).toEqual(["1 Mystic Remora"]);
    expect(group("Moved (1)")).toEqual(["1 Sol RingMain deck, then Sideboard"]);
    expect(group("Number of copies (1)")).toEqual(["Forest6 before, 5 after"]);
    expect(group("Command zone (1)")).toEqual([
      "Commander: None before, Atraxa after",
    ]);
    expect(screen.queryByRole("heading", { name: /^Printing/ })).toBeNull();
  });

  it("say so when there are none, and there is nothing to copy or download", async () => {
    const user = open(MAIN);

    expect(
      screen.getByText("These two lists have the same cards.")
    ).toBeInTheDocument();
    for (const name of ["Copy the swap list", "Download as CSV"]) {
      expect(button(name)).toHaveAttribute("aria-disabled", "true");
    }
    await user.click(button("Download as CSV"));
    expect(files).toEqual([]);
  });

  it("leave a change the main build overtook aside, and name it", () => {
    open([card("Forest", 5), STUDY, RING], [card("Forest", 9), STUDY, RING]);

    expect(
      screen.getByText("These two lists have the same cards.")
    ).toBeInTheDocument();
    expect(group("To check in Table B2 (1)")).toEqual([
      "Forest (Main deck). Your change: 5 copies. Main build now: 9 copies.",
    ]);
  });

  it("name a change of printing, which only the CSV can carry", () => {
    open([FOREST, STUDY, card("Sol Ring", 1, { scryfallId: "other" })]);

    expect(group("Printing (1)")).toEqual(["1 Sol Ring"]);
    expect(button("Copy the swap list")).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    expect(button("Download as CSV")).toHaveAttribute("aria-disabled", "false");
  });
});

describe("the swap list", () => {
  const WANTED = [FOREST, REMORA, RING];

  it("is copied as text, and the button says so", async () => {
    const user = open(WANTED);
    const writeText = withClipboard(async () => undefined);
    await user.click(button("Copy the swap list"));

    expect(writeText).toHaveBeenCalledWith(
      "OUT 1 Rhystic Study\nIN 1 Mystic Remora"
    );
    expect(await screen.findByRole("button", { name: "Copied" })).toBeVisible();
  });

  it("stays on screen to copy by hand when the browser refuses", async () => {
    const user = open(WANTED);
    withClipboard(async () => {
      throw new Error("denied");
    });
    await user.click(button("Copy the swap list"));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue(
      "OUT 1 Rhystic Study\nIN 1 Mystic Remora"
    );
    expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
  });

  it("is downloaded as a CSV named after the two lists", async () => {
    const user = open(WANTED);
    await user.click(button("Download as CSV"));

    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({
      name: "Main-build-Table-B2.csv",
      file: { type: "text/csv;charset=utf-8;" },
    });
    expect(await textOf(files[0]?.file)).toContain(
      '"Out","Rhystic Study",1,"Main deck"'
    );
  });
});

describe("choosing the lists", () => {
  it("compares two builds of the deck", async () => {
    await addBuild("Table B2", [FOREST, REMORA, RING]);
    await addBuild("Budget", [FOREST, STUDY]);
    const user = open([FOREST, REMORA, RING]);

    await screen.findAllByRole("option", { name: "Budget" });
    await user.selectOptions(screen.getByLabelText("From"), "Budget");

    expect(await screen.findByText("3 differences")).toBeInTheDocument();
    expect(group("Out (1)")).toEqual(["1 Rhystic StudyGame Changer"]);
    expect(group("In (2)")).toEqual(["1 Mystic Remora", "1 Sol Ring"]);
  });

  it("reads a saved version only once it is chosen, with its zones", async () => {
    const id = builds.addSnapshot([
      FOREST,
      STUDY,
      card("Sol Ring", 1, { zone: "sideboard" }),
    ]);
    versions = [{ id, name: "Before the shop" }];
    const asked: string[] = [];
    server.events.on("request:start", ({ request }) => {
      asked.push(new URL(request.url).pathname);
    });
    const user = open(MAIN);
    await screen.findAllByRole("option", {
      name: "Before the shop (Dec 1, 2026)",
    });
    const cardsRoute = `/api/decks/atraxa/snapshots/${id}/cards`;
    expect(asked).not.toContain(cardsRoute);

    await user.selectOptions(screen.getByLabelText("From"), `version/${id}`);

    expect(await screen.findByText("1 difference")).toBeInTheDocument();
    expect(asked).toContain(cardsRoute);
    expect(group("Moved (1)")).toEqual(["1 Sol RingSideboard, then Main deck"]);
  });

  it("asks for two different lists", async () => {
    const user = open([FOREST]);
    await user.selectOptions(screen.getByLabelText("To"), "main");

    expect(
      screen.getByText("Choose two different lists to compare them.")
    ).toBeInTheDocument();
  });

  it("says when a version was deleted meanwhile", async () => {
    versions = [{ id: "deleted", name: "Old list" }];
    const user = open(MAIN);
    await screen.findAllByRole("option", { name: /Old list/ });
    await user.selectOptions(screen.getByLabelText("To"), "version/deleted");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "“Old list (Dec 1, 2026)” no longer exists."
    );
  });

  it("offers to read a version again after a failure", async () => {
    const id = builds.addSnapshot([FOREST]);
    versions = [{ id, name: "Old list" }];
    server.use(
      http.get(
        "/api/decks/:id/snapshots/:snapshotId/cards",
        () => HttpResponse.json({ error: "Internal error" }, { status: 500 }),
        { once: true }
      )
    );
    const user = open(MAIN);
    await screen.findAllByRole("option", { name: /Old list/ });
    await user.selectOptions(screen.getByLabelText("To"), `version/${id}`);
    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("2 differences")).toBeInTheDocument();
  });

  it("keeps the two lists on screen when the others cannot be read", async () => {
    server.use(
      http.get("/api/decks/:id/snapshots", () =>
        HttpResponse.json({ error: "Internal error" }, { status: 500 })
      )
    );
    open([FOREST, STUDY]);

    expect(
      await screen.findByText(/^Some builds or saved versions/)
    ).toBeInTheDocument();
    expect(group("Out (1)")).toEqual(["1 Sol Ring"]);
    cleanup();
  });
});
