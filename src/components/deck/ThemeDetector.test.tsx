/**
 * What the archetype badges say in words: how sure the reading is and the words
 * it rests on, which a hover title kept from touch and keyboard (I-64
 * requirement 4.5).
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DetectedTheme } from "@/lib/deck/themes";
import { renderWithIntl } from "@/test/render-with-intl";
import { ThemeDetector } from "./ThemeDetector";

const TOKENS = {
  name: "Tokens",
  confidence: 0.724,
  matchedKeywords: ["create", "token", "populate", "army"],
} satisfies DetectedTheme;

describe("ThemeDetector", () => {
  it.each([
    ["en", "72% confidence (create, token, populate)"],
    ["fr", "72\u00a0% de confiance (create, token, populate)"],
  ] as const)(
    "writes the confidence and the first three keywords of an archetype in %s",
    (locale, words) => {
      renderWithIntl(<ThemeDetector themes={[TOKENS]} />, { locale });

      expect(
        screen.getByText(words, { normalizer: (text) => text })
      ).toBeVisible();
    }
  );
});
