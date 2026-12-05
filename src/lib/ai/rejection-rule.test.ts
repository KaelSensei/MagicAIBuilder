/**
 * Every rule the generated-deck validator applies names a stable code, and every code has a
 * sentence in every locale's catalogue (I-02 slice 3, the owner's decision of 2026-11-29).
 *
 * What the validator accepts and rejects is pinned by its own tests, left untouched:
 * `generated-deck-validation.test.ts`, `generated-deck-legality.test.ts`,
 * `generated-deck-size.test.ts` and `golden-evaluation.test.ts`. This file pins only the codes.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AIDeckResponse } from "@/app/api/ai/build/types";
import { isRecord } from "@/lib/guards";
import { buildScryfallNameIndex } from "@/lib/scryfall/name-index";
import { aScryfallCard } from "@/test/builders/scryfall";
import { ALL_GENERATED_DECK_CARDS } from "./fixtures/generated-deck-cards";
import { checkGeneratedDeckLegalityCoded } from "./generated-deck-legality";
import { validateGeneratedDeckCoded } from "./generated-deck-validation";
import { describeRejectionRule } from "./rejection-rule";
import {
  REJECTION_RULE_CODES,
  rejectionRuleMessageKey,
  type RejectionRule,
  type RejectionRuleCode,
} from "./rejection-rule-code";

/** A legendary creature Scryfall marks not legal in Commander, in a set already out. */
const NOT_LEGAL_LEGEND = aScryfallCard({
  name: "Unsanctioned Legend",
  type_line: "Legendary Creature — Human",
  legalities: { commander: "not_legal" },
});
const CARD_DATA = buildScryfallNameIndex([
  ...ALL_GENERATED_DECK_CARDS,
  NOT_LEGAL_LEGEND,
]);
/** Before the preview fixtures' release day; bracket 4 sets no Game Changer limit. */
const CHECK = { today: new Date("2026-11-16T12:00:00Z"), bracket: 4 } as const;

type Cards = AIDeckResponse["cards"];
const NINETY_NINE_ISLANDS: Cards = [
  { name: "Island", quantity: 99, category: "land" },
];

function reply(
  commander: string,
  {
    partner = null,
    cards = NINETY_NINE_ISLANDS,
  }: {
    readonly partner?: string | null;
    readonly cards?: Cards;
  } = {}
): AIDeckResponse {
  return { commander, partner, cards };
}

/** The rules the card-data check names for `deck`; none when it accepts the deck. */
function cardDataRules(deck: AIDeckResponse): readonly RejectionRule[] {
  const verdict = checkGeneratedDeckLegalityCoded(deck, CARD_DATA, CHECK);
  return verdict.status === "rejected" ? verdict.reasons : [];
}

/** One reply that breaks each rule of the validator, and the code it must name. */
const BROKEN_RULES: readonly {
  readonly code: RejectionRuleCode;
  readonly rules: () => readonly RejectionRule[];
}[] = [
  {
    code: "invalid_structure",
    rules: () => validateGeneratedDeckCoded({ commander: "Talrand" }),
  },
  {
    code: "no_commander",
    rules: () => validateGeneratedDeckCoded(reply("  ")),
  },
  {
    code: "card_without_name",
    rules: () =>
      validateGeneratedDeckCoded(
        reply("Talrand, Sky Summoner", {
          cards: [{ name: " ", quantity: 1, category: "other" }],
        })
      ),
  },
  {
    code: "invalid_quantity",
    rules: () =>
      validateGeneratedDeckCoded(
        reply("Talrand, Sky Summoner", {
          cards: [{ name: "Island", quantity: 0, category: "land" }],
        })
      ),
  },
  {
    code: "unknown_commander",
    rules: () => cardDataRules(reply("Totally Real Commander")),
  },
  {
    code: "not_a_commander",
    rules: () => cardDataRules(reply("Grizzly Bears")),
  },
  {
    code: "banned",
    rules: () => cardDataRules(reply("Leovold, Emissary of Trest")),
  },
  {
    code: "not_legal",
    rules: () => cardDataRules(reply(NOT_LEGAL_LEGEND.name)),
  },
  {
    code: "preview",
    rules: () => cardDataRules(reply("Tidewater Admiral")),
  },
  {
    code: "unknown_partner",
    rules: () =>
      cardDataRules(
        reply("Talrand, Sky Summoner", { partner: "Totally Real Partner" })
      ),
  },
  {
    code: "cannot_share_command_zone",
    rules: () =>
      cardDataRules(
        reply("Talrand, Sky Summoner", { partner: "Thrasios, Triton Hero" })
      ),
  },
  {
    code: "too_many_cards",
    rules: () =>
      cardDataRules(
        reply("Talrand, Sky Summoner", {
          cards: [
            { name: "Sol Ring", quantity: 1, category: "ramp" },
            {
              name: "Persistent Petitioners",
              quantity: 99,
              category: "creature",
            },
          ],
        })
      ),
  },
];

/** The value at a dotted key path of a catalogue, or undefined when the path is missing. */
function messageAt(catalogue: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (node, key) => (isRecord(node) ? node[key] : undefined),
      catalogue
    );
}

const MESSAGES_DIR = join(process.cwd(), "src", "messages");
/** Every locale with a catalogue, the dormant ones included: not only those `routing` serves. */
const LOCALES = readdirSync(MESSAGES_DIR);

function deckCatalogue(locale: string): unknown {
  return JSON.parse(
    readFileSync(join(MESSAGES_DIR, locale, "deck.json"), "utf8")
  );
}

describe("rejection rule codes", () => {
  it.each(BROKEN_RULES)(
    "names $code for the rule the reply breaks",
    ({ code, rules }) => {
      expect(rules().map((rule) => rule.code)).toEqual([code]);
    }
  );

  it.each(BROKEN_RULES)(
    "words the $code rule as one English sentence for the server log",
    ({ rules }) => {
      const sentences = rules().map((rule) => describeRejectionRule(rule));

      expect(sentences).toEqual([expect.stringMatching(/^\S[^\n]*\.$/)]);
    }
  );

  it("knows each code once, and each has a reply that breaks its rule", () => {
    expect(BROKEN_RULES.map(({ code }) => code).toSorted()).toEqual(
      [...REJECTION_RULE_CODES].toSorted()
    );
  });

  it.each(LOCALES)(
    "has a sentence for every code in the %s catalogue",
    (locale) => {
      const catalogue = deckCatalogue(locale);

      const missing = REJECTION_RULE_CODES.filter(
        (code) =>
          typeof messageAt(catalogue, rejectionRuleMessageKey(code)) !==
          "string"
      );

      expect(missing).toEqual([]);
    }
  );
});
