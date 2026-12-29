/** Bulk edit: planning a pasted decklist against the deck, and resolving its command zone. */
import { describe, expect, it } from "vitest";
import { planBulkEdit, resolveBulkEdit } from "./bulk-edit";
import { parseTextDecklist } from "./import";
import { indexPrintings } from "./import-printings";
import type { DeckFormat } from "./formats";
import type { DeckCard } from "./types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { buildScryfallNameIndex } from "@/lib/scryfall/name-index";
import type { PairingCard } from "./partner-abilities";
import {
  AMY_POND,
  PIR,
  SHABRAZ,
  TENTH_DOCTOR,
  TYMNA,
  WILSON,
} from "./fixtures/partner-cards";

/** A Scryfall card whose printing id derives from its name. */
function scryfall(
  name: string,
  extra: Partial<ScryfallCard> = {}
): ScryfallCard {
  return {
    id: `${name.toLowerCase().replaceAll(/\W+/g, "-")}-printing`,
    name,
    mana_cost: "",
    cmc: 0,
    type_line: "Legendary Creature",
    oracle_text: "",
    color_identity: [],
    colors: [],
    set: "cmm",
    set_name: "Commander Masters",
    rarity: "rare",
    prices: { usd: null, usd_foil: null, eur: null },
    keywords: [],
    legalities: { commander: "legal" },
    ...extra,
  };
}

/** The Partner line as Oracle prints it on Kraum and Thrasios. */
const PARTNER_LINE =
  "Partner (You can have two commanders if both have partner.)";

/** A Scryfall card carrying a fixture's name, type line and Oracle text. */
function scryfallOf(card: PairingCard): ScryfallCard {
  return scryfall(card.name, {
    type_line: card.typeLine,
    oracle_text: card.oracleText,
  });
}

/** A deck row; only the fields the planner compares are meaningful. */
function row(
  id: string,
  name: string,
  extra: Partial<DeckCard> = {}
): DeckCard {
  return {
    id,
    name,
    manaCost: "",
    cmc: 0,
    typeLine: "Basic Land — Forest",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
    category: "land",
    quantity: 1,
    zone: "main",
    ...extra,
  };
}

/** A deck holding these rows and an empty command zone. */
function deckOf(cards: DeckCard[], format: DeckFormat = "commander") {
  return {
    format,
    cards,
    maybeboard: [],
    commander: null,
    partner: null,
    companion: null,
  };
}

describe("planBulkEdit", () => {
  it("drops surplus copies from the last printing first, removing rows it empties", () => {
    const cards = [
      row("forest-a", "Forest", { quantity: 4 }),
      row("forest-b", "Forest", { quantity: 3 }),
      row("forest-c", "Forest", { quantity: 2 }),
    ];

    const plan = planBulkEdit(
      deckOf(cards),
      parseTextDecklist("Deck\n6 Forest")
    );

    expect(plan.removedCardIds).toEqual(["forest-c"]);
    expect(plan.quantityChanges).toEqual([{ cardId: "forest-b", quantity: 2 }]);
  });

  // I-96 slice 4: an undo gives the row back what it held, so both prices leave with the printing.
  it("says both prices of the printing a row leaves and of the one it takes", () => {
    const forest = row("forest", "Forest", {
      scryfallId: "old",
      price: 1.25,
      priceEur: 0.9,
      printingSource: "owned",
    });
    const printed = scryfall("Forest", {
      id: "new",
      set: "lea",
      collector_number: "294",
      prices: { usd: "20.00", eur: "15.50" },
    });

    const plan = planBulkEdit(
      deckOf([forest]),
      parseTextDecklist("1 Forest (LEA) 294"),
      indexPrintings([printed])
    );

    expect(plan.printingChanges).toMatchObject([
      {
        from: {
          scryfallId: "old",
          price: 1.25,
          priceEur: 0.9,
          printingSource: "owned",
        },
        to: { scryfallId: "new", price: 20, priceEur: 15.5 },
      },
    ]);
  });

  it("says a row saved before the euro price has none, and gives no reason for its printing", () => {
    const { priceEur: _priceEur, ...older } = row("forest", "Forest");
    const printed = scryfall("Forest", { set: "lea", collector_number: "294" });

    const plan = planBulkEdit(
      deckOf([older]),
      parseTextDecklist("1 Forest (LEA) 294"),
      indexPrintings([printed])
    );

    expect(plan.printingChanges).toMatchObject([
      { from: { priceEur: null, printingSource: "legacy" } },
    ]);
  });

  it("caps repeated lines of one card at the 99 copies a single line allows", () => {
    const plan = planBulkEdit(
      deckOf([]),
      parseTextDecklist("60 Relentless Rats\n60 Relentless Rats")
    );

    expect(plan.additions).toEqual([
      { name: "Relentless Rats", quantity: 99, zone: "main" },
    ]);
  });
});

describe("resolveBulkEdit — command zone", () => {
  it("keeps the commander's printing and row when only the partner changes", () => {
    const kraum = row("kraum-row", "Kraum, Ludevic's Opus", {
      scryfallId: "kraum-promo-printing",
      category: "commander",
      notes: "the promo",
    });
    const deck = {
      ...deckOf([]),
      commander: kraum,
      partner: row("tymna-row", "Tymna the Weaver"),
    };
    const plan = planBulkEdit(
      deck,
      parseTextDecklist(
        "Commander\n1 Kraum, Ludevic's Opus\n1 Thrasios, Triton Hero"
      )
    );

    const result = resolveBulkEdit(
      plan,
      buildScryfallNameIndex([
        scryfall("Kraum, Ludevic's Opus", {
          keywords: ["Partner"],
          oracle_text: PARTNER_LINE,
        }),
        scryfall("Thrasios, Triton Hero", {
          keywords: ["Partner"],
          oracle_text: PARTNER_LINE,
        }),
      ]),
      "commander"
    );

    expect(plan.removedCardIds).toEqual([]);
    expect(result).toEqual({
      status: "ready",
      edit: expect.objectContaining({
        commandZone: {
          clearedSlots: ["partner", "companion"],
          cards: [
            {
              card: expect.objectContaining({ name: "Thrasios, Triton Hero" }),
              slot: "partner",
            },
          ],
          patch: {
            commanderId: "kraum-promo-printing",
            commanderName: "Kraum, Ludevic's Opus",
            partnerId: "thrasios-triton-hero-printing",
            companionId: null,
            pairingType: "partner",
          },
        },
      }),
    });
  });

  /** Resolves an edited list against an empty deck, every name found. */
  function resolveText(
    text: string,
    cards: readonly ScryfallCard[],
    format: DeckFormat = "commander"
  ) {
    const plan = planBulkEdit(deckOf([], format), parseTextDecklist(text));
    return resolveBulkEdit(plan, buildScryfallNameIndex(cards), format);
  }

  // Duel Commander rule 304.2: banned as commander, still allowed in the main deck.
  it("refuses to seat a card the format bans as commander, and takes it in the deck list", () => {
    const lumra = scryfall("Lumra, Bellow of the Woods", {
      legalities: { duel: "restricted" },
    });
    const seated = "Commander\n1 Lumra, Bellow of the Woods";

    expect(resolveText(seated, [lumra], "duel")).toEqual({
      status: "bannedAsCommander",
      name: "Lumra, Bellow of the Woods",
    });
    expect(resolveText(seated, [lumra], "commander").status).toBe("ready");
    expect(
      resolveText("Deck\n1 Lumra, Bellow of the Woods", [lumra], "duel").status
    ).toBe("ready");
  });

  it("refuses to seat a partner the format bans as commander", () => {
    const partner = { keywords: ["Partner"], oracle_text: PARTNER_LINE };

    expect(
      resolveText(
        "Commander\n1 Thrasios, Triton Hero\n1 Tymna the Weaver",
        [
          scryfall("Thrasios, Triton Hero", partner),
          scryfall("Tymna the Weaver", {
            ...partner,
            legalities: { duel: "restricted" },
          }),
        ],
        "duel"
      )
    ).toEqual({ status: "bannedAsCommander", name: "Tymna the Weaver" });
  });

  it("keeps a banned commander the deck already has, which the panel reports", () => {
    const lumra = row("lumra-row", "Lumra, Bellow of the Woods", {
      category: "commander",
    });
    const plan = planBulkEdit(
      { ...deckOf([], "duel"), commander: lumra },
      parseTextDecklist(
        "Commander\n1 Lumra, Bellow of the Woods\n1 Tymna the Weaver"
      )
    );

    const result = resolveBulkEdit(
      plan,
      buildScryfallNameIndex([
        scryfall("Lumra, Bellow of the Woods", {
          legalities: { duel: "restricted" },
          keywords: ["Partner"],
          oracle_text: PARTNER_LINE,
        }),
        scryfall("Tymna the Weaver", {
          keywords: ["Partner"],
          oracle_text: PARTNER_LINE,
        }),
      ]),
      "duel"
    );

    expect(result.status).toBe("ready");
  });

  it("refuses a partner a Father & son commander cannot pair with", () => {
    const result = resolveText("Commander\n1 Splinter\n1 Sol Ring", [
      scryfall("Splinter", { oracle_text: "Partner—Father & son" }),
      scryfall("Sol Ring"),
    ]);

    expect(result).toEqual({ status: "invalidPartner", name: "Sol Ring" });
  });

  it("refuses a partner-with card that names another commander (CR 702.124j)", () => {
    const result = resolveText(
      "Commander\n1 Pir, Imaginative Rascal\n1 Shabraz, the Skyshark",
      [scryfallOf(PIR), scryfallOf(SHABRAZ)]
    );

    expect(result).toEqual({
      status: "invalidPartner",
      name: "Shabraz, the Skyshark",
    });
  });

  it("refuses a Partner commander beside a choose-a-Background commander (CR 702.124k)", () => {
    const result = resolveText(
      "Commander\n1 Wilson, Refined Grizzly\n1 Tymna the Weaver",
      [scryfallOf(WILSON), scryfallOf(TYMNA)]
    );

    expect(result).toEqual({
      status: "invalidPartner",
      name: "Tymna the Weaver",
    });
  });

  it("records the Doctor's companion pairing Amy Pond uses with a Doctor (CR 702.124g)", () => {
    const result = resolveText("Commander\n1 Amy Pond\n1 The Tenth Doctor", [
      scryfallOf(AMY_POND),
      scryfallOf(TENTH_DOCTOR),
    ]);

    expect(result).toMatchObject({
      status: "ready",
      edit: { commandZone: { patch: { pairingType: "doctor" } } },
    });
  });

  it("refuses the commander's own card as its partner", () => {
    const atraxa = scryfall("Atraxa, Praetors' Voice");

    const result = resolveText(
      "Commander\n1 Atraxa, Praetors' Voice\n1 Atraxa, Praetors' Voice",
      [atraxa]
    );

    expect(result).toEqual({
      status: "invalidPartner",
      name: "Atraxa, Praetors' Voice",
    });
  });

  it("refuses a companion line naming a card without Companion", () => {
    const result = resolveText(
      "Commander\n1 Atraxa, Praetors' Voice\nCompanion\n1 Sol Ring",
      [scryfall("Atraxa, Praetors' Voice"), scryfall("Sol Ring")]
    );

    expect(result).toEqual({
      status: "invalidCompanion",
      name: "Sol Ring",
      reason: "notCompanion",
    });
  });

  describe("Lutri as the companion", () => {
    const resolveLutri = (format: DeckFormat) =>
      resolveText(
        "Commander\n1 Atraxa, Praetors' Voice\nCompanion\n1 Lutri, the Spellchaser",
        [
          scryfall("Atraxa, Praetors' Voice"),
          scryfall("Lutri, the Spellchaser", {
            keywords: ["Companion", "Flash"],
          }),
        ],
        format
      );

    it.each([
      ["commander", "companionBanned"],
      ["brawl", "companionBanned"],
      ["oathbreaker", "companionNotInFormat"],
    ] as const)(
      "is refused in a %s deck, with the reason %s",
      (format, reason) => {
        expect(resolveLutri(format)).toEqual({
          status: "invalidCompanion",
          name: "Lutri, the Spellchaser",
          reason,
        });
      }
    );

    it("is accepted in a deck switched to a format that allows it", () => {
      expect(resolveLutri("modern")).toMatchObject({ status: "ready" });
    });
  });

  describe("a companion in an Oathbreaker deck (rule 906.13)", () => {
    const LURRUS = scryfall("Lurrus of the Dream-Den", {
      keywords: ["Companion"],
    });

    it("is refused when the text adds it", () => {
      expect(
        resolveText(
          "Commander\n1 Karn Liberated\nCompanion\n1 Lurrus of the Dream-Den",
          [scryfall("Karn Liberated"), LURRUS],
          "oathbreaker"
        )
      ).toEqual({
        status: "invalidCompanion",
        name: "Lurrus of the Dream-Den",
        reason: "companionNotInFormat",
      });
    });

    it("stays when the deck already holds it and the text changes the Oathbreaker", () => {
      const deck = {
        ...deckOf([], "oathbreaker"),
        commander: row("karn-row", "Karn Liberated"),
        companion: row("lurrus-row", "Lurrus of the Dream-Den"),
      };
      const plan = planBulkEdit(
        deck,
        parseTextDecklist(
          "Commander\n1 Ugin, the Ineffable\nCompanion\n1 Lurrus of the Dream-Den"
        )
      );

      expect(
        resolveBulkEdit(
          plan,
          buildScryfallNameIndex([scryfall("Ugin, the Ineffable"), LURRUS]),
          "oathbreaker"
        )
      ).toMatchObject({
        status: "ready",
        edit: { commandZone: { clearedSlots: ["commander", "partner"] } },
      });
    });
  });

  it("refuses a companion when the list names no commander", () => {
    const result = resolveText("Companion\n1 Jegantha, the Wellspring", [
      scryfall("Jegantha, the Wellspring", { keywords: ["Companion"] }),
    ]);

    expect(result).toEqual({
      status: "invalidCompanion",
      name: "Jegantha, the Wellspring",
      reason: "noCommander",
    });
  });
});
