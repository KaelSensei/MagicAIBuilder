/**
 * A cost read aloud, in the player's language (I-24 requirement 2).
 */
import { describe, expect, it } from "vitest";
import { renderHookWithProviders } from "@/test/render";
import { useManaCostWords } from "./useManaCostWords";

describe("useManaCostWords", () => {
  it.each([
    ["{2}{U/P}", "2, Blue or 2 life"],
    // CR 107.4f: a hybrid Phyrexian symbol is one of its two colours, or 2 life.
    ["{2}{G}{G/U/P}{U}", "2, Green, Green or Blue or 2 life, Blue"],
    ["{2/W}{C/B}{S}{X}", "2 or White, Colorless or Black, Snow, X"],
    ["", ""],
  ])("reads %s as '%s'", (cost, words) => {
    const { result } = renderHookWithProviders(() => useManaCostWords());

    expect(result.current(cost)).toBe(words);
  });

  it("reads a hybrid Phyrexian symbol in French", () => {
    const { result } = renderHookWithProviders(() => useManaCostWords(), {
      locale: "fr",
    });

    expect(result.current("{G/U/P}")).toBe("Vert ou Bleu ou 2 points de vie");
  });
});
