/**
 * I-50 requirements 4.4 and 4.6: the printings a printing brings to the
 * table, read from Scryfall's `all_parts` (https://scryfall.com/docs/api/cards,
 * "Related Card Objects", read 2026-12-20). The entries below have the shape
 * Scryfall gives them; the names and type lines are Scryfall's own.
 */
import { describe, expect, it } from "vitest";
import { cardPlatformInfo, type PlatformCardSource } from "./card-platform";

const TITHE_ID = "00000000-0000-4000-8000-0000000071e1";
const TREASURE_ID = "00000000-0000-4000-8000-00000007ea50";

/** One `all_parts` entry, as Scryfall writes it. */
function part(id: string, component: string, name: string, typeLine: string) {
  return {
    object: "related_card",
    id,
    component,
    name,
    type_line: typeLine,
    uri: `https://api.scryfall.com/cards/${id}`,
  };
}

const TITHE_ITSELF = part(
  TITHE_ID,
  "combo_piece",
  "Smothering Tithe",
  "Enchantment"
);
const TREASURE = part(
  TREASURE_ID,
  "token",
  "Treasure",
  "Token Artifact — Treasure"
);

const HELPER_ID = "00000000-0000-4000-8000-0000000e1b1e";
const BRUNA_ID = "00000000-0000-4000-8000-0000000b2a7a";
const BRISELA_ID = "00000000-0000-4000-8000-0000000b215e";

const BRUNA_ITSELF = part(
  BRUNA_ID,
  "meld_part",
  "Bruna, the Fading Light",
  "Legendary Creature — Angel Horror"
);
const GISELA = part(
  "00000000-0000-4000-8000-0000000915e1",
  "meld_part",
  "Gisela, the Broken Blade",
  "Legendary Creature — Angel Horror"
);
const BRISELA = part(
  BRISELA_ID,
  "meld_result",
  "Brisela, Voice of Nightmares",
  "Legendary Creature — Eldrazi Angel"
);

/** A printing of Smothering Tithe with the related parts given. */
function tithe(allParts?: unknown): PlatformCardSource {
  return { id: TITHE_ID, layout: "normal", all_parts: allParts };
}

/** The related cards the facts of `card` list. */
function relatedOf(card: PlatformCardSource) {
  const info = cardPlatformInfo(card, null);
  return info.kind === "known" ? info.related : undefined;
}

describe("cardPlatformInfo, related cards", () => {
  it("lists no related card for a printing Scryfall gives no related parts", () => {
    expect(relatedOf(tithe())).toEqual([]);
  });

  it("lists the token a printing makes as a piece", () => {
    expect(relatedOf(tithe([TITHE_ITSELF, TREASURE]))).toEqual([
      { role: "piece", scryfallId: TREASURE_ID, name: "Treasure" },
    ]);
  });

  it("lists the card a meld card melds into as its meld result", () => {
    const bruna = {
      id: BRUNA_ID,
      layout: "meld",
      all_parts: [BRUNA_ITSELF, GISELA, BRISELA],
    };

    expect(relatedOf(bruna)).toEqual([
      { role: "meldResult", scryfallId: BRISELA_ID, name: BRISELA.name },
    ]);
  });

  // Scryfall lists a printing among its own related parts: a token as a
  // token, a meld result as its own meld result.
  it("never lists the printing itself", () => {
    const treasure = { id: TREASURE_ID, all_parts: [TREASURE, TITHE_ITSELF] };
    const brisela = { id: BRISELA_ID, all_parts: [BRUNA_ITSELF, BRISELA] };

    expect(relatedOf(treasure)).toEqual([]);
    expect(relatedOf(brisela)).toEqual([]);
  });

  it.each([
    ["an emblem", "Elspeth, Knight-Errant Emblem", "Emblem — Elspeth"],
    ["a designation card", "The Monarch", "Card"],
    [
      "a dungeon and a designation on two faces",
      "Undercity // The Initiative",
      "Dungeon — Undercity // Card",
    ],
    [
      "an emblem and a designation on two faces",
      "The Ring // The Ring Tempts You",
      "Emblem // Card",
    ],
  ])(
    "lists %s Scryfall names as a combo piece as a piece",
    (_, name, typeLine) => {
      const helper = part(HELPER_ID, "combo_piece", name, typeLine);

      expect(relatedOf(tithe([TITHE_ITSELF, helper]))).toEqual([
        { role: "piece", scryfallId: HELPER_ID, name },
      ]);
    }
  );

  // A token's related parts name the cards that make it as combo pieces.
  it("leaves out a combo piece that is a card in its own right, or a checklist card", () => {
    const treasure = {
      id: TREASURE_ID,
      all_parts: [
        TREASURE,
        TITHE_ITSELF,
        part(HELPER_ID, "combo_piece", "Innistrad Checklist", "Card"),
      ],
    };

    expect(relatedOf(treasure)).toEqual([]);
  });

  // A set with two checklist cards numbers them (Arlinn Kord, SOI, read on Scryfall 2026-12-20).
  it.each([
    ["a numbered checklist card", "Shadows over Innistrad Checklist 2", "Card"],
    [
      "a card whose other face is a card in its own right",
      "Some Creature // Some Helper",
      "Creature — Human // Card",
    ],
  ])("leaves out %s", (_, name, typeLine) => {
    const entry = part(HELPER_ID, "combo_piece", name, typeLine);

    expect(relatedOf(tithe([TITHE_ITSELF, entry]))).toEqual([]);
  });

  // The ids become card cache keys and collection request identifiers.
  it("skips an entry that is not a related card with a Scryfall id and a name", () => {
    const malformed = [
      null,
      "Treasure",
      { ...TREASURE, id: undefined },
      { ...TREASURE, id: 42 },
      { ...TREASURE, id: "../cards/search?q=treasure" },
      { ...TREASURE, name: null },
    ];

    expect(relatedOf(tithe(malformed))).toEqual([]);
    expect(relatedOf(tithe({ data: [TREASURE] }))).toEqual([]);
  });

  it("lists a part Scryfall names twice once", () => {
    expect(relatedOf(tithe([TREASURE, TITHE_ITSELF, TREASURE]))).toEqual([
      { role: "piece", scryfallId: TREASURE_ID, name: "Treasure" },
    ]);
  });
});
