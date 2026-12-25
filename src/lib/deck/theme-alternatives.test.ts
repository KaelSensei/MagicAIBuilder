/**
 * The query and the reading of on-theme alternatives for a role (I-102 slice 4, requirements 4.1
 * and 4.2). Pure: the real matcher, the real identity clause and the real rulebreaker table run.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  alternativesQuery,
  themeAlternatives,
  type AlternativesDeck,
} from "./theme-alternatives";
import type { DeckTheme, ThemeHandle } from "./theme-match";
import { isRoleCategory, type RoleCategory } from "./theme-role";
import { CARD_CATEGORIES } from "./types";

const DRAGON: ThemeHandle = { kind: "creatureType", value: "Dragon" };

function themeOf(
  handles: DeckTheme["handles"],
  match: DeckTheme["match"] = "any"
): DeckTheme {
  return { handles, match, countBasics: false };
}

const DRAGONS = themeOf([DRAGON]);

function commandedBy(name: string, colorIdentity: string[]): AlternativesDeck {
  return aDeck({ commander: aDeckCard({ name, colorIdentity }) });
}

/** A Gruul deck, whose colours are stored green first. */
const GRUUL = commandedBy("Atarka, World Render", ["G", "R"]);

describe("alternativesQuery", () => {
  it("asks for ramp on a Dragon theme in a Gruul deck with the handle, the role, the identity and the legality, by mana value", () => {
    expect(alternativesQuery(DRAGONS, "ramp", GRUUL)).toBe(
      "(t:dragon OR keyword:changeling) " +
        '(o:"add {" OR o:"add one mana" OR o:"search your library for a basic land" OR o:"search your library for up to two basic land" OR o:"treasure token") -t:land ' +
        "id<=RG legal:commander order:cmc"
    );
  });

  it.each<{ readonly handle: ThemeHandle; readonly term: string }>([
    {
      handle: { kind: "creatureType", value: "Time Lord" },
      term: '(t:"time lord" OR keyword:changeling)',
    },
    { handle: { kind: "cardType", value: "Legendary" }, term: "t:legendary" },
    {
      handle: { kind: "nameWord", value: "Night" },
      term: String.raw`name:/\bnight\b/`,
    },
    {
      handle: { kind: "textWord", value: "+1/+1" },
      term: String.raw`o:/\+1\/\+1\b/`,
    },
    {
      handle: { kind: "firstLetter", value: "S", ignoreLeadingThe: false },
      term: "name:/^s/",
    },
    {
      handle: { kind: "firstLetter", value: "S", ignoreLeadingThe: true },
      term: "name:/^(the )?s/",
    },
    {
      handle: { kind: "textWord", value: " Add { " },
      term: String.raw`o:/\badd \{/`,
    },
    { handle: { kind: "cardType", value: " Snow " }, term: "t:snow" },
    // A quote or a parenthesis the player typed cannot close the term.
    { handle: { kind: "cardType", value: 'a") or (b' }, term: 't:"a) or (b"' },
    { handle: { kind: "cardType", value: "a)" }, term: 't:"a)"' },
  ])(
    "writes the handle $handle.kind $handle.value as $term",
    ({ handle, term }) => {
      expect(alternativesQuery(themeOf([handle]), "creature", GRUUL)).toBe(
        `${term} t:creature id<=RG legal:commander order:cmc`
      );
    }
  );

  it("joins two handles as the theme does: either of them, or both", () => {
    const handles: DeckTheme["handles"] = [
      { kind: "cardType", value: "Legendary" },
      { kind: "nameWord", value: "Night" },
    ];

    expect(alternativesQuery(themeOf(handles, "any"), "land", GRUUL)).toContain(
      String.raw`(t:legendary OR name:/\bnight\b/) t:land `
    );
    expect(alternativesQuery(themeOf(handles, "all"), "land", GRUUL)).toContain(
      String.raw`t:legendary name:/\bnight\b/ t:land `
    );
  });

  // CR 903.5e: Seluma admits Angels and basic lands whatever their identity.
  it("searches the identity a rulebreaker commander allows", () => {
    expect(
      alternativesQuery(
        DRAGONS,
        "creature",
        commandedBy("Seluma, Light of Aysen", ["W", "B"])
      )
    ).toContain("(id<=WB OR t:angel OR t:basic) legal:commander");
  });

  it("joins the identities of two commanders, and asks for colourless cards under a colourless one", () => {
    const partners = aDeck({
      commander: aDeckCard({
        name: "Tymna the Weaver",
        colorIdentity: ["B", "W"],
      }),
      partner: aDeckCard({
        name: "Kraum, Ludevic's Opus",
        colorIdentity: ["R", "U"],
      }),
    });

    expect(alternativesQuery(DRAGONS, "draw", partners)).toContain("id<=WUBR ");
    expect(
      alternativesQuery(DRAGONS, "draw", commandedBy("Kozilek", []))
    ).toContain("id<=c ");
  });

  it("asks for no identity without a commander or in a constructed format, and for that format's legality", () => {
    const modern = aDeck({
      format: "modern",
      commander: aDeckCard({ colorIdentity: ["R"] }),
    });

    expect(alternativesQuery(DRAGONS, "land", modern)).toBe(
      "(t:dragon OR keyword:changeling) t:land legal:modern order:cmc"
    );
    expect(alternativesQuery(DRAGONS, "land", aDeck())).toBe(
      "(t:dragon OR keyword:changeling) t:land legal:commander order:cmc"
    );
  });

  it.each<{ readonly category: RoleCategory; readonly wording: string }>([
    { category: "removal", wording: 'o:"destroy target"' },
    { category: "boardWipe", wording: 'o:"destroy all"' },
    { category: "draw", wording: 'o:"draw a card"' },
    { category: "protection", wording: "o:hexproof" },
    { category: "winCondition", wording: 'o:"win the game"' },
  ])(
    "asks for nonland cards that say $wording for $category",
    ({ category, wording }) => {
      const query = alternativesQuery(DRAGONS, category, GRUUL);

      expect(query).toContain(wording);
      expect(query).toContain(" -t:land ");
    }
  );
});

/** Copied from the cards' Scryfall pages, read 2026-12-25. */
const RECLUSE = aScryfallCard({
  id: "recluse",
  name: "Three Tree Mascot",
  cmc: 2,
  type_line: "Artifact Creature — Shapeshifter",
  oracle_text:
    "Changeling (This card is every creature type.)\n{1}, {T}: Add one mana of any color.",
});
const GADRAK = aScryfallCard({
  id: "gadrak",
  name: "Gadrak, the Crown-Scourge",
  cmc: 3,
  type_line: "Legendary Creature — Dragon",
  oracle_text:
    "Flying\nAt the beginning of your end step, create a Treasure token for each nontoken creature that died this turn.",
});
const PATRON = aScryfallCard({
  id: "patron",
  name: "Patron of the Arts",
  cmc: 3,
  type_line: "Creature — Dragon",
  oracle_text: "Flying\nWhen this creature enters, create a Treasure token.",
});

describe("themeAlternatives", () => {
  it("orders the cards by mana value, then by name, each with the handle and the role wording it matched", () => {
    const found = themeAlternatives([PATRON, GADRAK, RECLUSE], DRAGONS, "ramp");

    expect(found.map(({ card }) => card.name)).toEqual([
      "Three Tree Mascot",
      "Gadrak, the Crown-Scourge",
      "Patron of the Arts",
    ]);
    expect(found[0]).toMatchObject({
      handles: [{ handleIndex: 0, field: "oracleText", excerpt: "Changeling" }],
      role: {
        field: "oracleText",
        excerpt: "{1}, {T}: Add one mana of any color.",
      },
    });
    expect(found[1]?.handles).toEqual([
      {
        handleIndex: 0,
        field: "typeLine",
        excerpt: "Legendary Creature — Dragon",
      },
    ]);
  });

  it("names the type line for a role that is a card type", () => {
    const [patron] = themeAlternatives([PATRON], DRAGONS, "creature");

    expect(patron?.role).toEqual({
      field: "typeLine",
      excerpt: "Creature — Dragon",
    });
  });

  it("leaves out a card the theme's own matcher finds off theme, or whose role no wording shows", () => {
    const servant = aScryfallCard({
      id: "servant",
      name: "Dragonlord's Servant",
      type_line: "Creature — Goblin Shaman",
      oracle_text: "Dragon spells you cast cost {1} less to cast.",
    });
    const shivan = aScryfallCard({
      id: "shivan",
      name: "Shivan Dragon",
      type_line: "Creature — Dragon",
      oracle_text: "Flying",
    });

    expect(themeAlternatives([servant, shivan], DRAGONS, "ramp")).toEqual([]);
  });

  it("reads both faces of a two-faced card, and no reminder text", () => {
    const twoFaced = aScryfallCard({
      id: "jugan",
      name: "Jugan Defends the Temple // Remnant of the Rising Star",
      cmc: 3,
      type_line: "Enchantment — Saga // Enchantment Creature — Dragon Spirit",
      card_faces: [
        {
          name: "Jugan Defends the Temple",
          type_line: "Enchantment — Saga",
          oracle_text:
            'I — Create a 1/1 green Human Monk creature token with "{T}: Add {G}."',
        },
        {
          name: "Remnant of the Rising Star",
          type_line: "Enchantment Creature — Dragon Spirit",
          oracle_text: "Flying",
        },
      ],
    });
    const reminder = aScryfallCard({
      id: "reminder",
      name: "Reminder Dragon",
      type_line: "Creature — Dragon",
      oracle_text: "Hoard (Create a Treasure token.)",
    });

    expect(
      themeAlternatives([twoFaced, reminder], DRAGONS, "ramp").map(
        ({ card }) => card.id
      )
    ).toEqual(["jugan"]);
  });
});

describe("isRoleCategory", () => {
  it("names a role for every category but the command zone's and Other", () => {
    expect(
      CARD_CATEGORIES.filter((category) => !isRoleCategory(category)).toSorted()
    ).toEqual(["commander", "companion", "other"]);
  });
});
