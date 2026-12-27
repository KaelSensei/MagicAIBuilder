// @vitest-environment node
/**
 * A deck's theme and its builds reach no one through a public read (I-102
 * requirement 7.1, until slice 8 lets the owner share it; I-55 9.1, until
 * slice 11 lets the owner show one).
 *
 * The stub database holds one public, shared deck with a theme and answers a
 * query the way Prisma does: the columns `select` names, or every column but
 * the omitted ones. So a public read fails here as soon as it asks for the
 * theme or for the whole row, whichever file it is in. The shared link's page
 * and API are pinned column by column in `app/api/share/route.test.ts`, and a
 * fork in its own route's test.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const THEME_WORD = "Zubera";
const BUILD_WORD = "Table B2";
const OWNER = "owner-1";

const db = vi.hoisted(() => ({
  deck: vi.fn(),
  decks: vi.fn(),
  user: vi.fn(),
  deckIds: vi.fn(),
  none: vi.fn(),
  one: vi.fn(),
  apiKey: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: {
      findUnique: db.deck,
      findFirst: db.deck,
      findMany: db.decks,
      count: db.one,
    },
    deckCard: { groupBy: db.none },
    deckRating: { findMany: db.none },
    user: { findFirst: db.user, findUnique: db.user },
    userFollow: { count: db.one, findUnique: db.none },
    apiKey: { findUnique: db.apiKey, update: db.one },
    $queryRaw: db.deckIds,
  });
});

import { GET as listApiDecks } from "@/app/api/v1/decks/route";
import { GET as readApiDeck } from "@/app/api/v1/decks/[id]/route";
import { mintApiKey } from "@/lib/api/keys";
import { prismaCommanderDeckReader } from "@/lib/community/prisma-commander-deck-reader";
import { prisma } from "@/lib/db/prisma";
import { findDiscordEmbedDeck } from "@/lib/seo/discord-embed-deck";
import { findPublicProfile } from "@/lib/social/public-profile-lookup";
import { findDeckForViewer } from "./deck-for-viewer";
import { findSharedDeck } from "./shared-deck-lookup";
import { loadPublicDeckImage } from "./social-image";

type Row = Readonly<Record<string, unknown>>;

const isRow = (value: unknown): value is Row =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof Date);

const CREATED = new Date("2026-08-01T10:00:00.000Z");

/** The columns of the public deck, every one with a value a reader could see. */
const DECK: Row = {
  id: "deck-1",
  name: "Spirits of Kamigawa",
  description: "",
  tags: [],
  format: "commander",
  targetBracket: 3,
  manualBracket: null,
  budget: null,
  commanderId: "scryfall-1",
  commanderName: "Atraxa, Praetors' Voice",
  partnerId: null,
  companionId: null,
  pairingType: "none",
  shareToken: "token-1",
  shareEnabled: true,
  isPublic: true,
  moderationState: "visible",
  seekingFeedback: false,
  feedbackQuestion: null,
  isAIGenerated: false,
  forkedFromDeckId: null,
  forkedFromDeckName: null,
  forkedFromUserName: null,
  userId: OWNER,
  folderId: null,
  idempotencyKey: null,
  theme: {
    handles: [{ kind: "creatureType", value: THEME_WORD }],
    match: "any",
    countBasics: false,
  },
  version: 3,
  createdAt: CREATED,
  updatedAt: CREATED,
};

const COMMANDER: Row = {
  id: "card-1",
  deckId: "deck-1",
  scryfallId: "scryfall-1",
  name: "Atraxa, Praetors' Voice",
  manaCost: "{G}{W}{U}{B}",
  cmc: 4,
  typeLine: "Legendary Creature",
  oracleText: "",
  power: "4",
  toughness: "4",
  colorIdentity: ["W", "U", "B", "G"],
  isGameChanger: false,
  isBanned: false,
  price: 12,
  imageUri: "",
  artCropUri: "",
  category: "commander",
  quantity: 1,
  isCommander: true,
  isPartner: false,
  notes: null,
  zone: "main",
};

const PLAYER: Row = {
  id: OWNER,
  name: "Kamigawa Fan",
  username: "kamigawa",
  image: null,
  moderationState: "visible",
  createdAt: CREATED,
};

const DECK_RELATIONS: Row = {
  cards: [COMMANDER],
  user: PLAYER,
  ratings: [],
  votes: [],
  builds: [{ id: "build-1", name: BUILD_WORD }],
  _count: { cards: 1, likes: 0, comments: 0 },
};

/** A relation, or each of its rows, narrowed by the query's nested arguments. */
function narrowed(value: unknown, args: unknown): unknown {
  if (!isRow(args)) return value;
  if (Array.isArray(value)) return value.map((row) => narrowed(row, args));
  return isRow(value) ? answer(value, {}, args) : value;
}

/** The row as Prisma answers it for `select`, or for `omit` and `include`. */
function answer(columns: Row, relations: Row, args: Row): Row {
  const all = { ...columns, ...relations };
  const picked = isRow(args.select) ? args.select : args.include;
  const nested = Object.entries(isRow(picked) ? picked : {})
    .filter(([, wanted]) => wanted)
    .map(([key, wanted]) => [key, narrowed(all[key], wanted)]);
  if (isRow(args.select)) return Object.fromEntries(nested);
  const omitted = isRow(args.omit) ? args.omit : {};
  const kept = Object.entries(columns).filter(([key]) => !omitted[key]);
  return Object.fromEntries([...kept, ...nested]);
}

const deckRow = (args: Row) => answer(DECK, DECK_RELATIONS, args);
const context = { params: Promise.resolve({ id: "deck-1" }) };
/** A request of the public API, with a key of the deck's owner. */
const apiRequest = () =>
  new Request("http://localhost/api/v1/decks", {
    headers: { Authorization: `Bearer ${mintApiKey().token}` },
  });
const bodyOf = async (response: Response): Promise<unknown> => response.json();

beforeEach(() => {
  db.deck.mockImplementation(async (args: Row) => deckRow(args));
  db.decks.mockImplementation(async (args: Row) => [deckRow(args)]);
  db.user.mockImplementation(async (args: Row) =>
    answer(PLAYER, { decks: [{ ...DECK, ...DECK_RELATIONS }] }, args)
  );
  db.deckIds.mockResolvedValue([{ id: "deck-1" }]);
  db.none.mockResolvedValue([]);
  db.one.mockResolvedValue(1);
  db.apiKey.mockResolvedValue({
    id: "key-1",
    userId: OWNER,
    scopes: ["decks:read"],
    revokedAt: null,
    expiresAt: null,
    lastUsedAt: null,
  });
});

describe("a deck's theme and builds in what others can read", () => {
  it.each([
    ["the public page, to a visitor", () => findDeckForViewer("deck-1", null)],
    ["the public page, to its owner", () => findDeckForViewer("deck-1", OWNER)],
    ["the share link", () => findSharedDeck("token-1")],
    ["the deck image", () => loadPublicDeckImage("deck-1")],
    ["the Discord embed", () => findDiscordEmbedDeck(prisma, "deck-1")],
    ["the player's profile", () => findPublicProfile("kamigawa", null)],
    [
      "the commander's page",
      () =>
        prismaCommanderDeckReader(prisma).listPublicDecksByCommanderSlug(
          "atraxa"
        ),
    ],
    [
      "the public API's deck",
      async () => bodyOf(await readApiDeck(apiRequest(), context)),
    ],
    [
      "the public API's list",
      async () => bodyOf(await listApiDecks(apiRequest())),
    ],
  ])("are left out of %s", async (_surface, read) => {
    const sent = JSON.stringify(await read());

    // The deck was read, so what is absent means something.
    expect(sent).toMatch(/Spirits of Kamigawa|Atraxa/);
    expect(sent).not.toContain(THEME_WORD);
    expect(sent).not.toContain('"theme"');
    expect(sent).not.toContain(BUILD_WORD);
    expect(sent).not.toContain('"builds"');
  });
});
