// @vitest-environment node
/**
 * The decks a project reads (I-113 slice 2): the real adapter and the statistics' own identity rule,
 * over in-memory tables.
 */
import { expect, it } from "vitest";
import { inMemoryPrisma, type TableRow } from "@/test/in-memory-prisma-tables";
import { prismaProjectDecks } from "./prisma-project-decks";

const CREATED = new Date("2026-01-10T00:00:00.000Z");

const deckRow = (id: string, format = "commander", userId = "ana") => ({
  id,
  userId,
  name: `Deck ${id}`,
  format,
  targetBracket: 3,
  manualBracket: null,
  pairingType: "none",
  createdAt: CREATED,
  updatedAt: CREATED,
});

let cards = 0;
function cardRow(
  deckId: string,
  colorIdentity: readonly string[],
  overrides: TableRow = {}
): TableRow {
  cards += 1;
  return {
    id: `card-${cards}`,
    deckId,
    scryfallId: `printing-${cards}`,
    name: `Card ${cards}`,
    manaCost: "",
    cmc: 0,
    typeLine: "Instant",
    oracleText: "",
    power: null,
    toughness: null,
    colorIdentity,
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: null,
    artCropUri: null,
    category: "instant",
    quantity: 1,
    isCommander: false,
    isPartner: false,
    notes: null,
    zone: "main",
    ...overrides,
  };
}
const leader = {
  isCommander: true,
  category: "commander",
  typeLine: "Legendary Creature",
};

async function decksRead(pinned: readonly string[] = []) {
  const tables = new Map<string, readonly TableRow[]>([
    [
      "deck",
      [
        deckRow("led"),
        deckRow("pair"),
        deckRow("leaderless"),
        deckRow("empty"),
        deckRow("modern", "modern"),
        deckRow("other-modern", "modern"),
        deckRow("theirs", "commander", "bo"),
      ],
    ],
    [
      "deckCard",
      [
        cardRow("led", ["U"], { ...leader, name: "Talrand, Sky Summoner" }),
        // CR 903.4: the commander's identity counts, whatever a card beside it says.
        cardRow("led", ["R"]),
        cardRow("pair", ["B", "W"], { ...leader, name: "Tymna the Weaver" }),
        cardRow("pair", ["G", "U"], {
          ...leader,
          name: "Thrasios, Triton Hero",
          isCommander: false,
          isPartner: true,
        }),
        cardRow("leaderless", ["G"]),
        cardRow("leaderless", ["R"]),
        cardRow("leaderless", ["W"], { zone: "sideboard" }),
        cardRow("modern", ["R"]),
        cardRow("theirs", ["B"], leader),
      ],
    ],
  ]);
  const { prisma } = inMemoryPrisma(await import("@/lib/db/prisma"), tables);
  const read = await prismaProjectDecks(prisma).read("ana", pinned);
  return new Map(read.map(({ deckId, ...deck }) => [deckId, deck]));
}

it("reads the player's Commander decks, each with the identity the statistics give it", async () => {
  const decks = await decksRead();

  expect([...decks.keys()].sort()).toEqual([
    "empty",
    "leaderless",
    "led",
    "pair",
  ]);
  expect(decks.get("led")).toEqual({
    name: "Deck led",
    commanders: ["Talrand, Sky Summoner"],
    colorIdentity: ["U"],
    createdAt: CREATED,
    isCommanderDeck: true,
    hasCards: true,
  });
  expect(decks.get("pair")).toMatchObject({
    commanders: ["Tymna the Weaver", "Thrasios, Triton Hero"],
    colorIdentity: ["W", "U", "B", "G"],
  });
  // I-60 requirement 3.3: without a commander, the main deck's identity.
  expect(decks.get("leaderless")).toMatchObject({
    commanders: [],
    colorIdentity: ["R", "G"],
    hasCards: true,
  });
  expect(decks.get("empty")).toMatchObject({
    colorIdentity: [],
    hasCards: false,
  });
});

it("reads a pinned deck whatever its format is now, and never another player's", async () => {
  const decks = await decksRead(["modern", "theirs"]);

  expect(decks.get("modern")).toMatchObject({
    colorIdentity: ["R"],
    isCommanderDeck: false,
  });
  expect(decks.has("other-modern")).toBe(false);
  expect(decks.has("theirs")).toBe(false);
});
