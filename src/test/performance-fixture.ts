/**
 * The seeded database of the speed budgets (I-71 slice 8, spec 2.3 and 2.4):
 * a full public Commander deck, several public decks led by the same
 * commander, one player's large library and a 20,000-row collection.
 *
 * Two consumers: the query budgets (`src/test/query-budgets.prisma.test.ts`)
 * seed a small and a full one and compare them, and
 * `scripts/seed-performance-fixture.ts` seeds the one the Lighthouse job
 * audits. Everything is fixed: ids, dates and counts follow from the arguments.
 *
 * The players are invented. The cards are real ones, recorded from Scryfall on
 * 2026-12-14 (`completion-cards-2026-12-14.json`), with their real names, costs
 * and text. Their images are the app's own card back: an audit then measures
 * this site, not how fast Scryfall's image host answers a CI runner.
 *
 * @module test/performance-fixture
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import { commanderToSlug } from "@/lib/community/commander-slug";
import { BASIC_LAND_FOR } from "@/lib/deck/basic-land-names";
import recorded from "@/lib/deck/fixtures/completion-cards-2026-12-14.json";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { CARD_BACK_URL } from "@/lib/scryfall/images";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** How much a fixture holds. */
export interface FixtureSize {
  /** Invented players: each votes on, rates and comments every public deck. */
  readonly players: number;
  /** Public decks led by the commander, shared out among the players. */
  readonly publicDecks: number;
  /** Private decks of the first player, who opens My Decks. */
  readonly privateDecks: number;
  /** Cards other than the commander and the basic lands, one copy each. */
  readonly singletons: number;
  /** Copies of the basic land of each of the commander's colours. */
  readonly basicsPerColour: number;
  /** Rows of the first player's collection. */
  readonly collectionRows: number;
}

/** Which fixture: `key` opens every id, so several can share a database. */
export interface FixtureSpec {
  readonly key: string;
  /** The commander's name, one of the recorded cards. */
  readonly commander: string;
  readonly size: FixtureSize;
}

/**
 * The sizes spec 2.3 names: 100-card decks, ten public decks for one commander
 * and 20,000 collection rows. With its private decks, the first player's
 * library nearly fills a page of My Decks (50).
 */
export const FULL_SIZE: FixtureSize = {
  players: 6,
  publicDecks: 10,
  privateDecks: 40,
  singletons: 67,
  basicsPerColour: 8,
  collectionRows: 20_000,
};

/** The fixture the Lighthouse job audits; `lighthouserc.yml` names its pages. */
export const AUDITED_FIXTURE: FixtureSpec = {
  key: "audit",
  commander: "Atraxa, Praetors' Voice",
  size: FULL_SIZE,
};

/** What a test or an audit opens in a seeded fixture. */
export interface SeededFixture {
  /** Owns the featured deck, the private decks and the collection. */
  readonly ownerId: string;
  /** A public deck copied from another one, and copied in turn. */
  readonly featuredDeckId: string;
  readonly commanderSlug: string;
}

/** Every row of a fixture, in the order the foreign keys ask for. */
export interface FixtureRows {
  readonly users: readonly Prisma.UserCreateManyInput[];
  readonly decks: readonly Prisma.DeckCreateManyInput[];
  readonly cards: readonly Prisma.DeckCardCreateManyInput[];
  readonly votes: readonly Prisma.DeckVoteCreateManyInput[];
  readonly ratings: readonly Prisma.DeckRatingCreateManyInput[];
  readonly comments: readonly Prisma.DeckCommentCreateManyInput[];
  readonly collection: readonly Prisma.CollectionCardCreateManyInput[];
}

/** The invented players; a fixture takes the first ones. */
const PLAYER_NAMES = [
  "Mirelle Voss",
  "Tobin Ashgrove",
  "Ysolde Karr",
  "Bram Quillfeather",
  "Nadia Fenwright",
  "Corwin Pell",
] as const;

/** The day every seeded deck was last changed; later decks a minute earlier. */
const SEEDED_AT = Date.UTC(2026, 11, 1, 12);
const MINUTE_MS = 60_000;

const RECORDED_ROWS: readonly unknown[] = recorded;
const RECORDED_CARDS: readonly ScryfallCard[] =
  RECORDED_ROWS.filter(isScryfallCard);

const DESCRIPTION = [
  "## Game plan",
  "",
  "Land early ramp, protect the commander, then win with a wide board.",
  "",
  "## Mulligans",
  "",
  "Keep three lands and one piece of ramp. Send back seven cards without either.",
].join("\n");

/** The numbers 1 to `count`. */
function oneTo(count: number): readonly number[] {
  return Array.from({ length: count }, (_, index) => index + 1);
}

function recordedCard(name: string): ScryfallCard {
  const card = RECORDED_CARDS.find((candidate) => candidate.name === name);
  if (!card) throw new Error(`${name} is not a recorded card`);
  return card;
}

/** One card of the list every deck of a fixture holds. */
interface ListedCard {
  readonly card: ScryfallCard;
  readonly quantity: number;
  readonly isCommander: boolean;
}

/**
 * The fixture's deck list: the commander, `singletons` cards within its colour
 * identity (CR 903.5c), one copy each (CR 903.5b), and its basic lands.
 */
function deckList({ commander, size }: FixtureSpec): readonly ListedCard[] {
  const leader = recordedCard(commander);
  const identity = new Set(leader.color_identity);
  const singletons = RECORDED_CARDS.filter(
    (card) =>
      card.name !== commander &&
      !card.type_line.startsWith("Basic Land") &&
      card.color_identity.every((colour) => identity.has(colour))
  ).slice(0, size.singletons);
  if (singletons.length < size.singletons)
    throw new Error(
      `Only ${singletons.length} recorded cards fit ${commander}`
    );
  const basics = Object.entries(BASIC_LAND_FOR).flatMap(([colour, name]) =>
    leader.color_identity.some((held) => held === colour) ? [name] : []
  );
  return [
    { card: leader, quantity: 1, isCommander: true },
    ...singletons.map((card) => ({ card, quantity: 1, isCommander: false })),
    ...basics.map((name) => ({
      card: recordedCard(name),
      quantity: size.basicsPerColour,
      isCommander: false,
    })),
  ];
}

function deckCardRow(
  deckId: string,
  { card, quantity, isCommander }: ListedCard,
  position: number
): Prisma.DeckCardCreateManyInput {
  const row = makeDeckCard(card);
  return {
    id: `${deckId}-card-${position}`,
    deckId,
    scryfallId: card.id,
    name: row.name,
    manaCost: row.manaCost,
    cmc: row.cmc,
    typeLine: row.typeLine,
    oracleText: row.oracleText,
    power: row.power,
    toughness: row.toughness,
    colorIdentity: row.colorIdentity,
    isGameChanger: row.isGameChanger,
    imageUri: CARD_BACK_URL,
    artCropUri: CARD_BACK_URL,
    category: isCommander ? "commander" : row.category,
    quantity,
    isCommander,
  };
}

const playerId = (key: string, position: number): string =>
  `${key}-player-${position}`;
const publicDeckId = (key: string, position: number): string =>
  `${key}-deck-${position}`;

/** What to open in the fixture `spec` describes. */
export function seededFixtureOf({
  key,
  commander,
}: FixtureSpec): SeededFixture {
  return {
    ownerId: playerId(key, 1),
    featuredDeckId: publicDeckId(key, 1),
    commanderSlug: commanderToSlug(commander),
  };
}

function userRows({ key, size }: FixtureSpec): Prisma.UserCreateManyInput[] {
  const names = PLAYER_NAMES.slice(0, size.players);
  if (names.length < size.players)
    throw new Error(`Only ${names.length} invented players exist`);
  return names.map((name, index) => ({
    id: playerId(key, index + 1),
    name,
    username: `${name.toLowerCase().replaceAll(" ", "-")}-${key}`,
    email: `${playerId(key, index + 1)}@performance-fixture.test`,
    onboardingDone: true,
    createdAt: new Date(SEEDED_AT),
  }));
}

/**
 * The deck a public deck was copied from: the first one, except that the first
 * is a copy of the second. The featured deck then has an original to credit
 * and copies to list, the two reads a deck page makes beside the deck.
 */
function originalOf(key: string, position: number): string {
  return publicDeckId(key, position === 1 ? 2 : 1);
}

function deckRows(spec: FixtureSpec): Prisma.DeckCreateManyInput[] {
  const { key, commander, size } = spec;
  const [shortName = commander] = commander.split(",");
  const common = {
    format: "commander",
    commanderName: commander,
    commanderId: recordedCard(commander).id,
    // Its Game Changers put the list above bracket 3.
    targetBracket: 4,
    createdAt: new Date(SEEDED_AT),
  };
  return [
    ...oneTo(size.publicDecks).map((position) => ({
      ...common,
      id: publicDeckId(key, position),
      name: `${shortName}, list ${position}`,
      description: DESCRIPTION,
      isPublic: true,
      userId: playerId(key, ((position - 1) % size.players) + 1),
      forkedFromDeckId: originalOf(key, position),
      updatedAt: new Date(SEEDED_AT - position * MINUTE_MS),
    })),
    ...oneTo(size.privateDecks).map((position) => ({
      ...common,
      id: `${key}-private-${position}`,
      name: `${shortName}, draft ${position}`,
      userId: playerId(key, 1),
      updatedAt: new Date(SEEDED_AT - position * MINUTE_MS),
    })),
  ];
}

/** Each player's vote, rating and comment on each public deck. */
function communityRows({
  key,
  size,
}: FixtureSpec): Pick<FixtureRows, "votes" | "ratings" | "comments"> {
  const pairs = oneTo(size.publicDecks).flatMap((deck) =>
    oneTo(size.players).map((player) => ({
      deck,
      player,
      id: `${publicDeckId(key, deck)}-by-${player}`,
      deckId: publicDeckId(key, deck),
      userId: playerId(key, player),
      createdAt: new Date(SEEDED_AT + player * MINUTE_MS),
      updatedAt: new Date(SEEDED_AT + player * MINUTE_MS),
    }))
  );
  return {
    // Uneven on purpose, so the listing has something to rank.
    votes: pairs.map(({ deck, player, ...row }) => ({
      ...row,
      value: (deck + player) % 4 === 0 ? -1 : 1,
    })),
    ratings: pairs.map(({ deck, player, ...row }) => ({
      ...row,
      rating: 3 + ((deck + player) % 3),
    })),
    comments: pairs.map(({ deck: _deck, player, ...row }) => ({
      ...row,
      body: "How often does this list find its second colour by turn three?",
    })),
  };
}

/** Real names in turn, under printing ids that no printing has. */
function collectionRows({
  key,
  size,
}: FixtureSpec): Prisma.CollectionCardCreateManyInput[] {
  return oneTo(size.collectionRows).map((position) => ({
    id: `${key}-owned-${position}`,
    scryfallId: `00000000-0000-4000-8000-${String(position).padStart(12, "0")}`,
    name: RECORDED_CARDS[position % RECORDED_CARDS.length]?.name ?? "Forest",
    quantity: 1 + (position % 4),
    condition: "NM",
    imageUri: CARD_BACK_URL,
    userId: playerId(key, 1),
    createdAt: new Date(SEEDED_AT),
  }));
}

/**
 * Every row of the fixture `spec` describes; the same rows on each call.
 *
 * @throws when `spec` asks for more players or cards than are recorded, or for
 *   a commander that is not
 */
export function performanceFixtureRows(spec: FixtureSpec): FixtureRows {
  const decks = deckRows(spec);
  const list = deckList(spec);
  return {
    users: userRows(spec),
    decks,
    cards: decks.flatMap(({ id }) =>
      id === undefined
        ? []
        : list.map((listed, index) => deckCardRow(id, listed, index + 1))
    ),
    ...communityRows(spec),
    collection: collectionRows(spec),
  };
}

/** The deletion of the fixture's players, which cascades to all they own. */
function removal(client: PrismaClient, spec: FixtureSpec) {
  return client.user.deleteMany({
    where: {
      id: { in: PLAYER_NAMES.map((_, i) => playerId(spec.key, i + 1)) },
    },
  });
}

/**
 * Writes the fixture in one transaction, in place of an earlier one of the
 * same key. Touches no other row.
 *
 * @param client - a client on a throwaway or local database
 * @returns what to open in it
 */
export async function seedPerformanceFixture(
  client: PrismaClient,
  spec: FixtureSpec
): Promise<SeededFixture> {
  const rows = performanceFixtureRows(spec);
  await client.$transaction([
    removal(client, spec),
    client.user.createMany({ data: [...rows.users] }),
    client.deck.createMany({ data: [...rows.decks] }),
    client.deckCard.createMany({ data: [...rows.cards] }),
    client.deckVote.createMany({ data: [...rows.votes] }),
    client.deckRating.createMany({ data: [...rows.ratings] }),
    client.deckComment.createMany({ data: [...rows.comments] }),
    client.collectionCard.createMany({ data: [...rows.collection] }),
  ]);
  return seededFixtureOf(spec);
}

/** Deletes the fixture's players and all they own; no other row. */
export async function removePerformanceFixture(
  client: PrismaClient,
  spec: FixtureSpec
): Promise<void> {
  await removal(client, spec);
}
