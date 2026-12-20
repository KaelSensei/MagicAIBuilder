/**
 * The Tabletop Simulator export (I-50 requirements 4.1 to 4.7): a saved
 * object with the library face down and the command zone apart, each card
 * shown by Scryfall's own picture. Sociable: run through the export entry
 * points the dialog calls, and read back as the JSON the game loads
 * (https://kb.tabletopsimulator.com/custom-content/save-file-format/, read
 * 2026-12-20).
 */
import { describe, expect, it } from "vitest";
import {
  NO_EXPORT_CONTEXT,
  NO_EXPORT_OPTIONS,
  exportContextOf,
  exportDeckWithOptions,
  type ExportContext,
  type ExportOptions,
} from "@/lib/deck/export";
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { CardPlatformInfo } from "@/lib/scryfall/card-platform";
import type { RelatedCard } from "@/lib/scryfall/related-cards";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const CARD_BACK =
  "https://magic-ai-builder.vercel.app/images/tabletop-card-back.png";

/** The part of a saved object these tests read. */
interface SavedObject {
  readonly Name: string;
  readonly Nickname: string;
  readonly Description: string;
  readonly HideWhenFaceDown: boolean;
  readonly Transform: { readonly posX: number; readonly rotZ: number };
  readonly CardID?: number;
  readonly DeckIDs?: readonly number[];
  readonly CustomDeck: Readonly<
    Record<string, { readonly FaceURL: string; readonly BackURL: string }>
  >;
  readonly ContainedObjects?: readonly SavedObject[];
  readonly States?: Readonly<Record<string, SavedObject>>;
}

/** The address of the picture these tests give one side of a card. */
function picture(name: string, side: "front" | "back" = "front"): string {
  const file = encodeURIComponent(name);
  return `https://cards.scryfall.io/normal/${side}/0/0/${file}.jpg?1783918420`;
}

/** A deck card whose printing id is its name, so its picture is found by it. */
function card(name: string, overrides: Partial<DeckCard> = {}): DeckCard {
  return aDeckCard({ id: name, name, scryfallId: name, ...overrides });
}

const SIDAR = card("Sidar Kondo of Jamuraa");
const VIAL = card("Vial Smasher the Fierce");
const LURRUS = card("Lurrus of the Dream-Den");
const SOL_RING = card("Sol Ring");
const PLAINS = card("Plains", { quantity: 3 });
const NEGATE = card("Negate", { quantity: 2, zone: "sideboard" });
const COUNTERSPELL = card("Counterspell", { zone: "maybeboard" });
const DELVER = card("Delver of Secrets // Insectile Aberration");

/** Every card above, pictured; Delver of Secrets on both of its sides. */
const PICTURED: ExportContext = exportContextOf(
  [SIDAR, VIAL, LURRUS, SOL_RING, PLAINS, NEGATE, COUNTERSPELL, DELVER].map(
    ({ name }) =>
      aCardPlatformInfo({
        scryfallId: name,
        pictures: [
          { imageUrl: picture(name), artist: `Artist of ${name}` },
          ...(name === DELVER.name
            ? [{ imageUrl: picture(name, "back"), artist: "Nils Hamm" }]
            : []),
        ],
      })
  )
);

function exported(
  deck: Deck,
  options: Partial<ExportOptions> = {},
  context: ExportContext = PICTURED
) {
  return exportDeckWithOptions(deck, "tts", {
    context,
    options: { ...NO_EXPORT_OPTIONS, ...options },
  });
}

/** What the game would put on the table from the exported file. */
function tableOf(
  deck: Deck,
  options: Partial<ExportOptions> = {},
  context: ExportContext = PICTURED
): readonly SavedObject[] {
  const save: { readonly ObjectStates: readonly SavedObject[] } = JSON.parse(
    exported(deck, options, context).content
  );
  return save.ObjectStates;
}

/** The card names of a pile, one per copy, or of a card lying alone. */
function cardsIn(object: SavedObject | undefined): readonly string[] {
  if (object === undefined) return [];
  return (object.ContainedObjects ?? [object]).map((held) => held.Nickname);
}

const FACE_DOWN = 180;
const FACE_UP = 0;

describe("Tabletop Simulator export", () => {
  it("lays each commander and the companion face up on their own, and the main deck face down in one pile", () => {
    const table = tableOf(
      aDeck({
        commander: SIDAR,
        partner: VIAL,
        companion: LURRUS,
        cards: [SOL_RING, PLAINS],
      })
    );

    expect(
      table.map((object) => [
        object.Name,
        object.Transform.rotZ,
        cardsIn(object),
      ])
    ).toEqual([
      ["CardCustom", FACE_UP, ["Sidar Kondo of Jamuraa"]],
      ["CardCustom", FACE_UP, ["Vial Smasher the Fierce"]],
      ["CardCustom", FACE_UP, ["Lurrus of the Dream-Den"]],
      ["Deck", FACE_DOWN, ["Sol Ring", "Plains", "Plains", "Plains"]],
    ]);
  });

  it("lays the objects beside one another, never on top of one another", () => {
    const table = tableOf(
      aDeck({ commander: SIDAR, partner: VIAL, cards: [SOL_RING, PLAINS] })
    );

    const places = table.map((object) => object.Transform.posX);
    expect(new Set(places).size).toBe(table.length);
  });

  it("shows each card by its picture exactly as Scryfall wrote the address, with the product's own back", () => {
    const [commander] = tableOf(aDeck({ commander: SIDAR, cards: [] }));

    expect(Object.values(commander?.CustomDeck ?? {})).toEqual([
      {
        FaceURL: picture("Sidar Kondo of Jamuraa"),
        BackURL: CARD_BACK,
        NumWidth: 1,
        NumHeight: 1,
        BackIsHidden: true,
      },
    ]);
  });

  // Scryfall asks for the artist beside its pictures, Wizards for its Fan
  // Content notice (I-50 requirement 4.3).
  it("says who drew each card, and that the file is unofficial Fan Content", () => {
    const [commander] = tableOf(aDeck({ commander: SIDAR, cards: [] }));

    expect(commander?.Description).toBe(
      [
        "Illustrated by Artist of Sidar Kondo of Jamuraa",
        "MagicAIBuilder is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.",
      ].join("\n")
    );
  });

  it("turns a card printed on both sides over to its back, as a second state", () => {
    const [library] = tableOf(aDeck({ cards: [DELVER, SOL_RING] }));
    const delver = library?.ContainedObjects?.[0];
    const back = delver?.States?.["2"];

    expect(Object.keys(delver?.States ?? {})).toEqual(["2"]);
    expect(Object.values(delver?.CustomDeck ?? {})[0]?.FaceURL).toBe(
      picture(DELVER.name)
    );
    expect(Object.values(back?.CustomDeck ?? {})[0]?.FaceURL).toBe(
      picture(DELVER.name, "back")
    );
    expect(back?.Description).toContain("Illustrated by Nils Hamm");
    expect(library?.ContainedObjects?.[1]).not.toHaveProperty("States");
  });

  // The hundreds of a card's id name its picture in `CustomDeck` ("ex. id =
  // 354, index = 3", the save file format's own comment).
  it("gives every side its own picture number, and each card the id that points to it", () => {
    const table = tableOf(
      aDeck({ commander: SIDAR, cards: [DELVER, PLAINS, SOL_RING] })
    );
    const held = table.flatMap((object) => object.ContainedObjects ?? [object]);
    const sides = held.flatMap((object) => [
      object,
      ...Object.values(object.States ?? {}),
    ]);

    for (const side of sides) {
      expect(Object.keys(side.CustomDeck)).toEqual([
        String((side.CardID ?? 0) / 100),
      ]);
    }
    const faceOf = new Map(
      sides.map((side) => [
        side.CardID,
        Object.values(side.CustomDeck)[0]?.FaceURL,
      ])
    );
    expect(new Set(faceOf.values()).size).toBe(5);
    expect(faceOf.size).toBe(5);
  });

  it("lists a pile's cards and pictures as the game reads them", () => {
    const [library] = tableOf(aDeck({ cards: [SOL_RING, PLAINS] }));

    expect(library?.DeckIDs).toEqual(
      library?.ContainedObjects?.map((held) => held.CardID)
    );
    expect(
      Object.values(library?.CustomDeck ?? {}).map((sheet) => sheet.FaceURL)
    ).toEqual([picture("Sol Ring"), picture("Plains")]);
  });

  // The game has no pile of one card: the converter the format was read from
  // writes a lone card too (tts-deckconverter, `tts/builder.go`).
  it("lays a main deck of one card as a card, face down", () => {
    const table = tableOf(aDeck({ cards: [SOL_RING] }));

    expect(table.map(({ Name, Transform }) => [Name, Transform.rotZ])).toEqual([
      ["CardCustom", FACE_DOWN],
    ]);
  });

  it("puts nothing on the table for an empty deck", () => {
    expect(tableOf(aDeck({ cards: [] }))).toEqual([]);
  });

  it("leaves the sideboard and the Considering cards out, and says so, until the player adds them", () => {
    const deck = aDeck({
      commander: SIDAR,
      cards: [SOL_RING, PLAINS, NEGATE, COUNTERSPELL],
    });

    expect(tableOf(deck).flatMap(cardsIn)).not.toContain("Negate");
    expect(tableOf(deck).flatMap(cardsIn)).not.toContain("Counterspell");
    expect(exported(deck).notices).toEqual([
      {
        kind: "cardDropped",
        cardName: "Negate",
        quantity: 2,
        from: "sideboard",
      },
      {
        kind: "cardDropped",
        cardName: "Counterspell",
        quantity: 1,
        from: "maybeboard",
      },
    ]);
  });

  it("lays the sideboard and the Considering cards in face-down piles of their own when the player adds them", () => {
    const deck = aDeck({
      commander: SIDAR,
      cards: [SOL_RING, PLAINS, NEGATE, COUNTERSPELL],
    });
    const both = { includeSideboard: true, includeConsidering: true };

    const [, library, sideboard, considering] = tableOf(deck, both);

    expect(cardsIn(library)).toEqual([
      "Sol Ring",
      "Plains",
      "Plains",
      "Plains",
    ]);
    expect(cardsIn(sideboard)).toEqual(["Negate", "Negate"]);
    expect(cardsIn(considering)).toEqual(["Counterspell"]);
    expect(
      [sideboard, considering].map((pile) => pile?.Transform.rotZ)
    ).toEqual([FACE_DOWN, FACE_DOWN]);
    expect(exported(deck, both).notices).toEqual([]);
  });

  // The game hides a face-down object's name when its HideWhenFaceDown is on; each card in a pile
  // keeps its own, so its name stays hidden.
  it("names each pile, and shows the name of a pile lying face down, so it is told apart from another", () => {
    const table = tableOf(
      aDeck({
        name: "Lim-Dûl's Vault",
        cards: [SOL_RING, PLAINS, NEGATE, COUNTERSPELL],
      }),
      { includeSideboard: true, includeConsidering: true }
    );

    // A card lying alone is no pile: it keeps its own name.
    expect(table.map((object) => object.Nickname)).toEqual([
      "Lim-Dûl's Vault",
      "Lim-Dûl's Vault (sideboard)",
      "Counterspell",
    ]);
    expect(table.map((object) => object.HideWhenFaceDown)).toEqual([
      false,
      false,
      true,
    ]);
    expect(
      table[0]?.ContainedObjects?.map((held) => held.HideWhenFaceDown)
    ).toEqual([true, true, true, true]);
  });

  it("lays every copy of a Considering card, in a pile named after the deck", () => {
    const deck = aDeck({
      name: "Vault",
      cards: [
        SOL_RING,
        card("Counterspell", { zone: "maybeboard", quantity: 2 }),
      ],
    });
    const considering = tableOf(deck, { includeConsidering: true })[1];

    expect(considering?.Nickname).toBe("Vault (considering)");
    expect(cardsIn(considering)).toEqual(["Counterspell", "Counterspell"]);
  });

  it("lays a companion the sideboard also holds once, as the companion", () => {
    const deck = aDeck({
      format: "modern",
      companion: LURRUS,
      cards: [
        SOL_RING,
        PLAINS,
        card("Lurrus of the Dream-Den", { zone: "sideboard" }),
        NEGATE,
      ],
    });

    expect(
      tableOf(deck, { includeSideboard: true })
        .flatMap(cardsIn)
        .filter((name) => name === LURRUS.name)
    ).toHaveLength(1);
    expect(exported(deck).notices).not.toContainEqual(
      expect.objectContaining({ cardName: LURRUS.name })
    );
  });

  it("keeps the copies of the companion's card the sideboard holds beyond the companion itself", () => {
    const deck = aDeck({
      format: "modern",
      companion: LURRUS,
      cards: [
        SOL_RING,
        card("Lurrus of the Dream-Den", { zone: "sideboard", quantity: 2 }),
      ],
    });

    expect(
      tableOf(deck, { includeSideboard: true })
        .flatMap(cardsIn)
        .filter((name) => name === LURRUS.name)
    ).toHaveLength(2);
    expect(exported(deck).notices).toEqual([
      {
        kind: "cardDropped",
        cardName: LURRUS.name,
        quantity: 1,
        from: "sideboard",
      },
    ]);
  });

  // `setFormat` keeps a commander in a format that plays none.
  it("shuffles a commander kept from another format into the main deck, and says so", () => {
    const deck = aDeck({
      format: "modern",
      commander: SIDAR,
      cards: [SOL_RING],
    });

    expect(tableOf(deck).map(cardsIn)).toEqual([
      ["Sidar Kondo of Jamuraa", "Sol Ring"],
    ]);
    expect(exported(deck).notices).toEqual([
      {
        kind: "cardMoved",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
    ]);
  });

  it("keeps a card with no picture, under a plain back that carries its name, and says so", () => {
    const unpictured = card("Unpictured Card", { quantity: 2 });
    const deck = aDeck({ cards: [unpictured, SOL_RING] });

    const [library] = tableOf(deck);
    const [first] = library?.ContainedObjects ?? [];

    expect(cardsIn(library)).toEqual([
      "Unpictured Card",
      "Unpictured Card",
      "Sol Ring",
    ]);
    expect(Object.values(first?.CustomDeck ?? {})[0]?.FaceURL).toBe(CARD_BACK);
    expect(first?.Description).not.toContain("Illustrated by");
    expect(exported(deck).notices).toEqual([
      { kind: "imageMissing", cardName: "Unpictured Card", quantity: 2 },
    ]);
  });

  it("says no card has a picture when Scryfall could not be read", () => {
    const deck = aDeck({ commander: SIDAR, cards: [PLAINS] });

    expect(exported(deck, {}, NO_EXPORT_CONTEXT).notices).toEqual([
      { kind: "imageMissing", cardName: SIDAR.name, quantity: 1 },
      { kind: "imageMissing", cardName: PLAINS.name, quantity: 3 },
    ]);
  });

  // I-50 requirements 4.1 and 4.2, the testing strategy's image rule guard.
  it("links to nothing but Scryfall's whole-card pictures and the product's back", () => {
    const { content } = exported(
      aDeck({
        commander: SIDAR,
        companion: LURRUS,
        cards: [DELVER, PLAINS, NEGATE, card("Unpictured Card")],
      }),
      { includeSideboard: true }
    );

    const links = content.match(/https?:[^"\\]+/g) ?? [];
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(
        link === CARD_BACK ||
          link.startsWith("https://cards.scryfall.io/normal/")
      ).toBe(true);
    }
    expect(content).not.toMatch(/data:|art_crop|proxy-card-image/);
  });

  it("downloads as a JSON file named after the deck, the same on every run", () => {
    const deck = aDeck({ name: "Lim-Dûl's Vault", cards: [DELVER, PLAINS] });

    expect(exported(deck)).toMatchObject({
      fileName: "lim_dul_s_vault.json",
      mimeType: "application/json",
    });
    expect(exported(deck).content).toBe(exported(deck).content);
  });
});

/** The facts of a printing whose id is its name, with its one picture. */
function factsOf(
  name: string,
  overrides: Partial<CardPlatformInfo> = {}
): CardPlatformInfo {
  return aCardPlatformInfo({
    scryfallId: name,
    pictures: [{ imageUrl: picture(name), artist: `Artist of ${name}` }],
    ...overrides,
  });
}

/** A piece a printing brings to the table, whose printing id is its name. */
function piece(name: string): RelatedCard {
  return { role: "piece", scryfallId: name, name };
}

/** The pictures' addresses of a pile's cards, or of a card lying alone. */
function facesIn(object: SavedObject | undefined): readonly string[] {
  if (object === undefined) return [];
  return (object.ContainedObjects ?? [object]).flatMap((held) =>
    Object.values(held.CustomDeck).map((sheet) => sheet.FaceURL)
  );
}

const ADELINE = card("Adeline, Resplendent Cathar");
const TITHE = card("Smothering Tithe");

/** The cards above with the tokens they make, and those tokens' own facts. */
function withTokens(...facts: readonly CardPlatformInfo[]): ExportContext {
  return exportContextOf([...PICTURED.platforms.values(), ...facts]);
}

const ADELINE_AND_TITHE = withTokens(
  factsOf(ADELINE.name, { related: [piece("Human")] }),
  factsOf(TITHE.name, { related: [piece("Treasure")] }),
  factsOf("Human", { oracleId: "human-oracle" }),
  factsOf("Treasure", { oracleId: "treasure-oracle" })
);

describe("Tabletop Simulator export, the tokens the cards make", () => {
  it("lays the tokens the cards make face up in a pile of their own, after every other spot", () => {
    const table = tableOf(
      aDeck({ name: "Vault", commander: ADELINE, cards: [TITHE, SOL_RING] }),
      {},
      ADELINE_AND_TITHE
    );
    const tokens = table.at(-1);

    expect(table).toHaveLength(3);
    expect(tokens?.Name).toBe("Deck");
    expect(tokens?.Nickname).toBe("Vault (tokens)");
    expect(tokens?.Transform.rotZ).toBe(FACE_UP);
    expect(cardsIn(tokens)).toEqual(["Human", "Treasure"]);
    expect(facesIn(tokens)).toEqual([picture("Human"), picture("Treasure")]);
  });

  it("lays a token two cards make once", () => {
    const context = withTokens(
      factsOf(TITHE.name, { related: [piece("Treasure")] }),
      factsOf(SOL_RING.name, { related: [piece("Treasure")] }),
      factsOf("Treasure", { oracleId: "treasure-oracle" })
    );

    const table = tableOf(aDeck({ cards: [TITHE, SOL_RING] }), {}, context);

    expect(cardsIn(table.at(-1))).toEqual(["Treasure"]);
  });

  it("lays the first printing of a token two cards make in different printings, once", () => {
    const otherTreasure = { ...piece("Treasure"), scryfallId: "Treasure 2" };
    const context = withTokens(
      factsOf(TITHE.name, { related: [piece("Treasure")] }),
      factsOf(SOL_RING.name, { related: [otherTreasure] }),
      factsOf("Treasure", { oracleId: "treasure-oracle" }),
      factsOf("Treasure 2", { oracleId: "treasure-oracle" })
    );

    const table = tableOf(aDeck({ cards: [TITHE, SOL_RING] }), {}, context);

    expect(facesIn(table.at(-1))).toEqual([picture("Treasure")]);
  });

  // Past the related read's cap, or when Scryfall refused it, a token's printing has no facts.
  it("lays a token once when one of its printings was read and another was not", () => {
    const unreadTreasure = { ...piece("Treasure"), scryfallId: "Treasure 2" };
    const context = withTokens(
      factsOf(TITHE.name, { related: [unreadTreasure] }),
      factsOf(SOL_RING.name, { related: [piece("Treasure")] }),
      factsOf("Treasure", { oracleId: "treasure-oracle" })
    );

    const table = tableOf(aDeck({ cards: [TITHE, SOL_RING] }), {}, context);

    expect(facesIn(table.at(-1))).toEqual([picture("Treasure")]);
  });

  it("lays two tokens that share a name and differ, such as a white and a red Soldier", () => {
    const redSoldier = { ...piece("Soldier"), scryfallId: "Red Soldier" };
    const context = withTokens(
      factsOf(TITHE.name, { related: [piece("Soldier")] }),
      factsOf(SOL_RING.name, { related: [redSoldier] }),
      factsOf("Soldier", { oracleId: "white-soldier-oracle" }),
      factsOf("Red Soldier", { oracleId: "red-soldier-oracle" })
    );

    const table = tableOf(aDeck({ cards: [TITHE, SOL_RING] }), {}, context);

    expect(facesIn(table.at(-1))).toEqual([
      picture("Soldier"),
      picture("Red Soldier"),
    ]);
  });

  it("lays a lone token as a card, under a plain back with its name when it has no picture, and says so", () => {
    const deck = aDeck({ cards: [TITHE, SOL_RING] });
    const context = withTokens(
      factsOf(TITHE.name, { related: [piece("Treasure")] })
    );

    const token = tableOf(deck, {}, context).at(-1);

    expect([token?.Name, token?.Nickname]).toEqual(["CardCustom", "Treasure"]);
    expect(token?.Transform.rotZ).toBe(FACE_UP);
    expect(facesIn(token)).toEqual([CARD_BACK]);
    expect(exported(deck, {}, context).notices).toEqual([
      { kind: "imageMissing", cardName: "Treasure", quantity: 1 },
    ]);
  });

  it("lays the tokens of the cards the file holds, in the file's order", () => {
    const deck = aDeck({
      commander: ADELINE,
      companion: LURRUS,
      cards: [TITHE, NEGATE, COUNTERSPELL],
    });
    const context = withTokens(
      factsOf(ADELINE.name, { related: [piece("Human")] }),
      factsOf(LURRUS.name, { related: [piece("Cat")] }),
      factsOf(TITHE.name, { related: [piece("Treasure")] }),
      factsOf(NEGATE.name, { related: [piece("Clue")] }),
      factsOf(COUNTERSPELL.name, { related: [piece("Monarch")] })
    );
    const both = { includeSideboard: true, includeConsidering: true };

    expect(cardsIn(tableOf(deck, {}, context).at(-1))).toEqual([
      "Human",
      "Cat",
      "Treasure",
    ]);
    expect(cardsIn(tableOf(deck, both, context).at(-1))).toEqual([
      "Human",
      "Cat",
      "Treasure",
      "Clue",
      "Monarch",
    ]);
  });

  it("turns a token printed on both sides over to its back", () => {
    const context = withTokens(
      factsOf(TITHE.name, { related: [piece("Incubator")] }),
      factsOf("Incubator", {
        pictures: [
          { imageUrl: picture("Incubator"), artist: null },
          { imageUrl: picture("Incubator", "back"), artist: null },
        ],
      })
    );

    const [, token] = tableOf(aDeck({ cards: [TITHE] }), {}, context);

    expect(facesIn(token?.States?.["2"])).toEqual([
      picture("Incubator", "back"),
    ]);
  });
});

const BRUNA = card("Bruna, the Fading Light");
const BRISELA = "Brisela, Voice of Nightmares";
const MELDS_INTO_BRISELA: RelatedCard = {
  role: "meldResult",
  scryfallId: BRISELA,
  name: BRISELA,
};

// I-50 requirement 4.4: a meld card's back is the card it melds into.
describe("Tabletop Simulator export, meld cards", () => {
  it("turns a meld card over to the front of the card it melds into", () => {
    const context = withTokens(
      factsOf(BRUNA.name, { layout: "meld", related: [MELDS_INTO_BRISELA] }),
      factsOf(BRISELA, { layout: "meld" })
    );

    const table = tableOf(aDeck({ cards: [BRUNA] }), {}, context);
    const back = table[0]?.States?.["2"];

    expect(table).toHaveLength(1);
    expect(facesIn(table[0])).toEqual([picture(BRUNA.name)]);
    expect(facesIn(back)).toEqual([picture(BRISELA)]);
    expect(back?.Description).toContain(`Illustrated by Artist of ${BRISELA}`);
  });

  it("never shows the card a meld card melds into as its front when the meld card has no picture", () => {
    const context = withTokens(
      factsOf(BRUNA.name, {
        layout: "meld",
        pictures: [],
        related: [MELDS_INTO_BRISELA],
      }),
      factsOf(BRISELA, { layout: "meld" })
    );

    const [bruna] = tableOf(aDeck({ cards: [BRUNA] }), {}, context);

    expect(facesIn(bruna)).toEqual([CARD_BACK]);
    expect(bruna).not.toHaveProperty("States");
  });

  it("leaves a meld card one-sided when the card it melds into has no picture", () => {
    const context = withTokens(
      factsOf(BRUNA.name, { layout: "meld", related: [MELDS_INTO_BRISELA] }),
      factsOf(BRISELA, { layout: "meld", pictures: [] })
    );

    const [bruna] = tableOf(aDeck({ cards: [BRUNA] }), {}, context);

    expect(bruna).not.toHaveProperty("States");
  });
});
