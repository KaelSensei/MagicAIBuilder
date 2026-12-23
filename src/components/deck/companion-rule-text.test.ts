import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import type { CompanionCondition } from "@/lib/deck/companion";
import enDeck from "@/messages/en/deck.json";
import frDeck from "@/messages/fr/deck.json";
import { companionRuleText } from "./companion-rule-text";

/**
 * Every shape of companion rule, from the real catalogs. `CompanionZone.test.tsx` shows the ones a
 * card sets today; no card of the app sets the first four yet. The English cases come from the
 * tests of `describeCompanionCondition`, which this wording replaced.
 */

const en: Messages = { deck: enDeck };
const fr: Messages = { deck: frDeck };
const namespace = "deck.companion.rule";
const tEn = createTranslator({ locale: "en", messages: en, namespace });
const tFr = createTranslator({ locale: "fr", messages: fr, namespace });

describe("companionRuleText", () => {
  it.each<[CompanionCondition, string, string]>([
    [
      { type: "none" },
      "No deck-building restriction",
      "Aucune contrainte de construction",
    ],
    [
      { type: "mono_color", color: "R" },
      "Each card is exactly one color",
      "Chaque carte est d’une seule couleur",
    ],
    [
      { type: "nonland_maximum", value: 5 },
      "At most 5 nonland cards",
      "Au plus 5 cartes non-terrain",
    ],
    [
      { type: "singleton" },
      "Each nonland card has a different name",
      "Chaque carte non-terrain a un nom différent",
    ],
    [
      { type: "max_cmc", value: 2 },
      "Each permanent card's mana value ≤ 2",
      "Valeur de mana de 2 ou moins sur chaque carte de permanent",
    ],
    [
      { type: "even_cmc" },
      "Each nonland card's mana value is even",
      "Valeur de mana paire sur chaque carte non-terrain",
    ],
    [
      { type: "custom", rule: "kaheera" },
      "Deck may only contain creatures, lands, and cards with Companion",
      "Le deck ne contient que des créatures, des terrains et des cartes avec Compagnon",
    ],
  ])("words %o in both languages", (condition, english, french) => {
    expect(companionRuleText(tEn, condition)).toBe(english);
    expect(companionRuleText(tFr, condition)).toBe(french);
  });
});
