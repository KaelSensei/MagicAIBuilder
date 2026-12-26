// @vitest-environment node
/**
 * The published lists themselves (I-67 slice 13, first set): the five
 * Foundations Commander decks, each a complete deck the catalogue accepts.
 *
 * Colour identity and Commander legality need card data the lists do not
 * carry; they were checked against MTGJSON's files when the lists were read.
 */
import { describe, expect, it } from "vitest";
import { BASIC_LAND_FOR } from "@/lib/deck/basic-land-names";
import { COLLECTION_BATCH_SIZE } from "@/lib/scryfall/platform-card-reader";
import { recordPreconVersion, type Catalogue } from "./catalogue";
import { FOUNDATIONS_COMMANDER_LISTS } from "./foundations-commander/lists";
import { PUBLISHED_PRECONS } from "./published-precons";

const BASIC_LANDS: ReadonlySet<string> = new Set(Object.values(BASIC_LAND_FOR));

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * Wizards' decklists page, read 2026-12-25: the face commander and the basic
 * lands of each deck; the commander's colour identity from Scryfall, read
 * 2026-12-26.
 */
const PRINTED = [
  ["Calling All Angels", "Giada, Font of Hope", "Plains", 32, "W"],
  ["Keen Engineering", "Sai, Master Thopterist", "Island", 34, "U"],
  ["Wretched Ranks", "Ghoulcaller Gisa", "Swamp", 33, "B"],
  ["Reign of Dragons", "Lathliss, Dragon Queen", "Mountain", 32, "R"],
  ["Tramplesaurus Rex", "Ghalta, Primal Hunger", "Forest", 32, "G"],
] as const;

describe("the published precons", () => {
  it("are the five Foundations Commander decks, dated and sourced", () => {
    expect(PUBLISHED_PRECONS.map(({ name }) => name)).toEqual(
      PRINTED.map(([name]) => name)
    );
    for (const precon of PUBLISHED_PRECONS) {
      expect(precon).toMatchObject({
        version: 1,
        setCode: "fdc",
        releaseDate: "2026-10-02",
        sourceUrl:
          "https://magic.wizards.com/en/news/announcements/foundations-commander-decklists",
        sourceReadAt: "2026-12-25",
      });
    }
  });

  it("name their set, their commander and its colours, so that nothing else is read to show them", () => {
    expect(
      PUBLISHED_PRECONS.map(({ setName, commanders }) => ({
        setName,
        commanders,
      }))
    ).toEqual(
      PRINTED.map(([, name, , , colour]) => ({
        setName: "Foundations Commander",
        commanders: [{ name, colorIdentity: [colour] }],
      }))
    );
  });

  it("are versions the catalogue accepts, one after another", () => {
    const replayed = PUBLISHED_PRECONS.reduce<Catalogue>((stored, precon) => {
      const result = recordPreconVersion(stored, precon);
      if (result.kind === "rejected")
        throw new Error(`${precon.id}: ${result.reason}`);
      return result.catalogue;
    }, []);

    expect(replayed).toHaveLength(PRINTED.length);
  });

  it("name every printing once, by its Scryfall id", () => {
    for (const { cards } of PUBLISHED_PRECONS) {
      const ids = cards.map(({ scryfallId }) => scryfallId);
      expect(ids.filter((id) => !UUID.test(id))).toEqual([]);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("cost one card read of five requests for the whole line", () => {
    const ids = new Set(
      PUBLISHED_PRECONS.flatMap(({ cards }) =>
        cards.map(({ scryfallId }) => scryfallId)
      )
    );

    expect(ids.size).toBeGreaterThan(0);
    expect(Math.ceil(ids.size / COLLECTION_BATCH_SIZE)).toBeLessThanOrEqual(5);
  });
});

describe.each(PRINTED)("%s", (name, commander, basic, basics) => {
  const list = FOUNDATIONS_COMMANDER_LISTS.find((deck) => deck.name === name);

  // CR 903.5a: a Commander deck holds exactly 100 cards, its commander included.
  it(`holds 100 cards, led by ${commander}`, () => {
    const copies = list?.main.reduce((sum, [, quantity]) => sum + quantity, 1);

    expect(copies).toBe(100);
    expect(list?.commander.slice(1)).toEqual([1, commander]);
  });

  // CR 903.5b: other than basic lands, each card has a different English name.
  it("repeats no card but its basic lands", () => {
    const lines = list === undefined ? [] : [list.commander, ...list.main];
    const copies = new Map<string, number>();
    for (const [, quantity, card] of lines)
      copies.set(card, (copies.get(card) ?? 0) + quantity);

    expect([...copies].filter(([, count]) => count > 1)).toEqual([
      [basic, basics],
    ]);
    expect([...copies.keys()].filter((card) => BASIC_LANDS.has(card))).toEqual([
      basic,
    ]);
  });
});
