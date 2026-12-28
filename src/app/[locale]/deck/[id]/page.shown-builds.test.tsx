/**
 * The public page and its table view on a build the owner shows (I-55 9.2, 9.4), and whom the page
 * of a fork credits (9.5).
 *
 * The database is a stub with one public deck; the test reads what the pages hand their views and
 * renders the choice of builds, which the page makes itself.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  auth: vi.fn(),
  deck: vi.fn(),
  source: vi.fn(),
  builds: vi.fn(),
  getTranslations: vi.fn(),
}));
vi.mock(import("next-intl/server"), () => ({
  getTranslations: db.getTranslations,
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth: db.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: {
      findUnique: db.deck,
      findFirst: db.source,
      findMany: async () => [],
      count: async () => 0,
    },
    deckBuild: { findMany: db.builds },
  });
});

import { TableDeckView } from "@/components/deck/TableDeckView";
import { PublicDeckView } from "@/components/profile/PublicDeckView";
import {
  findManyBuilds,
  storedBuildRow,
} from "@/lib/deck/builds/testing/shown-build-rows";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { logger } from "@/lib/logger";
import { propsHandedTo } from "@/test/page-tree";
import { renderWithIntl } from "@/test/render-with-intl";
import { getTranslations } from "@/test/server-intl";
import PublicDeckPage, { generateMetadata } from "./page";
import DeckTablePage from "./table/page";

const MAIN = [newDeckCard("Forest", { quantity: 6 }), newDeckCard("Sol Ring")];
const DECK = {
  id: "deck-1",
  userId: "owner-1",
  isPublic: true,
  shareEnabled: false,
  moderationState: "visible",
  name: "Atraxa counters",
  description: "Proliferate everything.",
  format: "commander",
  targetBracket: 4,
  isAIGenerated: false,
  seekingFeedback: false,
  feedbackQuestion: null,
  forkedFromDeckId: null,
  forkedFromDeckName: null,
  forkedFromUserName: null,
  createdAt: new Date("2026-03-03T09:00:00.000Z"),
  updatedAt: new Date("2026-11-19T12:00:00.000Z"),
  cards: MAIN,
  user: null,
};

let builds: ReturnType<typeof storedBuildRow>[];

beforeEach(() => {
  builds = [
    storedBuildRow({
      slug: "table-b2",
      name: "Table B2",
      visibility: "withDeck",
      main: MAIN,
      wanted: [
        newDeckCard("Forest", { quantity: 4 }),
        newDeckCard("Mystic Remora"),
      ],
    }),
    storedBuildRow({
      slug: "secret-plan",
      name: "Secret plan",
      visibility: "private",
      main: MAIN,
      wanted: [newDeckCard("Forest", { quantity: 6 })],
    }),
  ];
  db.auth.mockResolvedValue(null);
  db.getTranslations.mockImplementation(getTranslations);
  db.deck.mockResolvedValue(DECK);
  db.source.mockResolvedValue(null);
  db.builds.mockImplementation(findManyBuilds(() => ({ deck: DECK, builds })));
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const at = (build?: string | string[]) => ({
  params: Promise.resolve({ locale: "en", id: DECK.id }),
  searchParams: Promise.resolve({ build }),
});
const open = async (build?: string | string[]) => {
  const props = propsHandedTo(await PublicDeckPage(at(build)), PublicDeckView);
  if (!props) throw new Error("No deck on the page");
  return props;
};
const names = (deck: {
  readonly cards: readonly { readonly name: string }[];
}) => deck.cards.map(({ name }) => name).toSorted();
const showChoice = (choice: ReactNode) => renderWithIntl(<>{choice}</>);

describe("the public page of a deck that shows a build", () => {
  it("opens on the main build, whatever the builder remembers, and offers the one shown", async () => {
    // What the owner's browser keeps for the builder (3.1).
    localStorage.setItem(
      "magic-ai-builder:last-builds:v1",
      JSON.stringify([{ deck: DECK.id, build: "table-b2" }])
    );

    const { deck, builds: choice } = await open();

    expect(names(deck)).toEqual(["Forest", "Sol Ring"]);
    expect(deck.shownBuild).toBeUndefined();
    showChoice(choice);
    expect(
      screen.getByRole("navigation", { name: "Builds of this deck" })
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(
      ["Main build", "Table B2"]
    );
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(
      "Main build"
    );
    expect(screen.getByRole("link", { name: "Table B2" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/deck\/deck-1\?build=table-b2$/)
    );
  });

  it("reads the build named in the address: its list, its text and what it changes", async () => {
    const { deck, builds: choice } = await open("table-b2");

    expect(names(deck)).toEqual(["Forest", "Mystic Remora"]);
    expect(deck.name).toBe("Atraxa counters");
    showChoice(choice);
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(
      "Table B2"
    );
    expect(screen.getByText("About Table B2")).toBeInTheDocument();
    const summary = screen.getByText(/3 differences/i);
    await userEvent.click(summary);
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent)
    ).toEqual(expect.arrayContaining([expect.stringContaining("Sol Ring")]));
  });

  it.each([
    ["private", "secret-plan"],
    ["unknown", "no-such"],
    ["malformed", "<b>"],
  ])(
    "answers a %s build with the main one and the same words",
    async (_, slug) => {
      const { deck, builds: choice } = await open(slug);

      expect(names(deck)).toEqual(["Forest", "Sol Ring"]);
      const { container } = showChoice(choice);
      const said = container.innerHTML;
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(said).not.toContain("ecret");
      showChoice((await open("another-unknown")).builds);
      expect(document.body.lastElementChild?.innerHTML).toBe(said);
    }
  );

  it("says nothing of builds for a deck that shows none", async () => {
    builds = builds.slice(1);

    const { deck, builds: choice } = await open();

    expect(deck).not.toHaveProperty("builds");
    expect(showChoice(choice).container).toBeEmptyDOMElement();
  });

  it("keeps the deck's own address for search engines, on every build", async () => {
    const main = await generateMetadata(at());

    expect(await generateMetadata(at("table-b2"))).toEqual(main);
    expect(JSON.stringify(main)).not.toMatch(/build=|Table B2/);
  });
});

describe("the table view of a deck that shows a build", () => {
  const openTable = async (build?: string) =>
    propsHandedTo(await DeckTablePage(at(build)), TableDeckView);

  it("lists the build, names it and leads back to it", async () => {
    const view = await openTable("table-b2");

    expect(view?.buildName).toBe("Table B2");
    expect(view?.deckHref).toBe("/deck/deck-1?build=table-b2");
    expect(view?.notice).toBeNull();
    expect(JSON.stringify(view?.deck)).toContain("Mystic Remora");
  });

  it("lists the main build, and says why, for one that is not shown", async () => {
    const view = await openTable("secret-plan");

    expect(view?.deckHref).toBe("/deck/deck-1");
    expect(view?.buildName).toBeUndefined();
    expect(JSON.stringify(view?.deck)).not.toContain("Mystic Remora");
    showChoice(view?.notice);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});

describe("the credit of a deck forked from a build", () => {
  const ORIGINAL = {
    id: "original-1",
    name: "Turbo Naus",
    user: { name: "Alex", username: "alex", moderationState: "visible" },
  };
  beforeEach(() => {
    db.deck.mockResolvedValue({ ...DECK, forkedFromDeckId: ORIGINAL.id });
    db.source.mockResolvedValue(ORIGINAL);
  });

  it("names the build while its owner shows it", async () => {
    db.builds.mockImplementation(
      async ({ where }: { readonly where: object }) =>
        "forks" in where ? [{ slug: "budget", name: "Budget" }] : []
    );

    expect((await open()).forkCredit).toMatchObject({
      name: "Turbo Naus",
      build: { slug: "budget", name: "Budget" },
    });
  });

  it("names the deck alone, and the page opens, when the build cannot be read", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    db.builds.mockRejectedValue(new Error("DB connection lost"));

    const { forkCredit } = await open();

    expect(forkCredit?.name).toBe("Turbo Naus");
    expect(forkCredit).not.toHaveProperty("build");
  });
});
