/**
 * Words a companion's deck-building rule in the player's language (`deck.companion.rule`
 * messages, I-04 AC-04-07).
 *
 * Deck building (ui), for the companion's row (`CompanionZone`). The rule itself, and which card
 * sets it, live in `lib/deck/companion.ts`.
 *
 * @module components/deck/companion-rule-text
 */
import type { useTranslations } from "next-intl";
import type { CompanionCondition } from "@/lib/deck/companion";

/** Translator scoped to `deck.companion.rule`. */
type CompanionRuleMessages = ReturnType<
  typeof useTranslations<"deck.companion.rule">
>;

/**
 * The rule's summary under the companion's name.
 *
 * @param t - translator scoped to `deck.companion.rule`
 * @param condition - the companion's rule
 * @returns one line in the player's language
 */
export function companionRuleText(
  t: CompanionRuleMessages,
  condition: CompanionCondition
): string {
  switch (condition.type) {
    case "none":
      return t("none");
    case "max_cmc":
      return t("maxManaValue", { max: condition.value });
    case "min_cmc":
      return t("minManaValue", { min: condition.value });
    case "even_cmc":
      return t("evenManaValues");
    case "odd_cmc":
      return t("obosh");
    case "distinct_mana_symbols":
      return t("jegantha");
    case "creature_types":
      return t("kaheera");
    case "shared_card_type":
      return t("umori");
    case "larger_deck":
      return t("yorion", { extra: condition.extra });
    case "mono_color":
      return t("oneColor");
    case "nonland_maximum":
      return t("maxNonlands", { max: condition.value });
    case "singleton":
      return t("singleton");
    case "custom":
      return t(condition.rule);
    default: {
      const unreachable: never = condition;
      return unreachable;
    }
  }
}
