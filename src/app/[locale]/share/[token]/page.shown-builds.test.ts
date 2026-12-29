// @vitest-environment node
/**
 * A share link's page and table view on a build the owner shows (I-55 9.3), and how soon a build
 * hidden again is gone from them.
 *
 * Sociable: the real token rules and cached reads, on a stub that holds one shared deck, which need
 * not be public.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ deck: vi.fn(), builds: vi.fn() }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: { findUnique: db.deck },
    deckBuild: { findMany: db.builds },
  });
});
vi.mock(import("next/cache"), () => import("@/test/data-cache-stand-in"));

import { ShareDeckView } from "@/components/deck/ShareDeckView";
import { TableDeckView } from "@/components/deck/TableDeckView";
import {
  findManyBuilds,
  storedBuildRow,
} from "@/lib/deck/builds/testing/shown-build-rows";
import { shareLinkCacheTag } from "@/lib/deck/share-link-cache";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { dataCache } from "@/test/data-cache-stand-in";
import { propsHandedTo } from "@/test/page-tree";
import SharePage from "./page";
import ShareTablePage from "./table/page";

const TOKEN = "abc123XYZ-_0";
const MAIN = [newDeckCard("Forest", { quantity: 6 })];
const DECK = {
  id: "deck-1",
  name: "Superfriends",
  format: "commander",
  targetBracket: 3,
  budget: null,
  isPublic: false,
  shareEnabled: true,
  shareToken: TOKEN,
  moderationState: "visible",
  cards: MAIN,
};
const aBuild = (slug: string, visibility: "private" | "withDeck") =>
  storedBuildRow({
    slug,
    name: `Name of ${slug}`,
    visibility,
    main: MAIN,
    wanted: [newDeckCard("Mystic Remora")],
  });

beforeEach(() => {
  const builds = [aBuild("table-b2", "withDeck"), aBuild("secret", "private")];
  db.deck.mockResolvedValue(DECK);
  db.builds.mockImplementation(findManyBuilds(() => ({ deck: DECK, builds })));
});
afterEach(() => dataCache.reset());

const at = (build?: string) => ({
  params: Promise.resolve({ locale: "en", token: TOKEN }),
  searchParams: Promise.resolve({ build }),
});
const open = async (build?: string) => {
  const props = propsHandedTo(await SharePage(at(build)), ShareDeckView);
  if (!props) throw new Error("No deck behind the link");
  return props;
};

describe("a share link to a deck that shows a build", () => {
  it("opens on the main build and names the one shown alone", async () => {
    const { deck } = await open();

    expect(deck.cards.map(({ name }) => name)).toEqual(["Forest"]);
    expect(deck.builds).toEqual([
      { slug: "table-b2", name: "Name of table-b2" },
    ]);
  });

  it("reads the build named in the address, on the page and at the table", async () => {
    const { deck } = await open("table-b2");
    const table = propsHandedTo(
      await ShareTablePage(at("table-b2")),
      TableDeckView
    );

    expect(deck.cards.map(({ name }) => name)).toEqual(["Mystic Remora"]);
    expect(table?.deckHref).toBe(`/share/${TOKEN}?build=table-b2`);
    expect(table?.buildName).toBe("Name of table-b2");
  });

  it("answers a private build as one that is not there", async () => {
    const secret = await open("secret");
    const unknown = await open("no-such");

    expect(secret).toEqual(unknown);
    expect(secret.deck.cards.map(({ name }) => name)).toEqual(["Forest"]);
  });

  it("keeps every read under the link's tag, which hiding a build purges", async () => {
    await open("table-b2");

    expect(dataCache.wraps.length).toBeGreaterThan(0);
    for (const { options } of dataCache.wraps) {
      expect(options?.tags).toContain(shareLinkCacheTag(TOKEN));
    }
  });
});
