/** French counts zero in the singular: « 0 carte », where English says "0 cards". */
import { createTranslator } from "next-intl";
import { expect, it } from "vitest";
import rules from "@/messages/fr/rules.json";

it.each([
  [0, "0 carte"],
  [1, "1 carte"],
  [2, "2 cartes"],
])("counts %i results in French as « %s »", (count, expected) => {
  const t = createTranslator({ locale: "fr", messages: { rules } });

  expect(t("rules.resultsCount", { count })).toBe(expected);
});
