// @vitest-environment node
import { describe, expect, it } from "vitest";
import { deckEmbedPath, embedOptionsOf } from "./embed-options";

describe("the address of a deck's embed", () => {
  it("names the deck, the theme and the language", () => {
    expect(deckEmbedPath("deck-1", { theme: "dark", lang: "fr" })).toBe(
      "/embed/deck/deck-1?theme=dark&lang=fr"
    );
  });

  it("keeps an id inside its own segment", () => {
    expect(deckEmbedPath("../a?b", { theme: "auto", lang: "en" })).toBe(
      "/embed/deck/..%2Fa%3Fb?theme=auto&lang=en"
    );
  });

  it.each(["auto", "light", "dark"] as const)(
    "is read back as it was written, in the %s theme",
    (theme) => {
      const options = { theme, lang: "fr" } as const;
      const { searchParams } = new URL(
        deckEmbedPath("deck-1", options),
        "https://site.example"
      );

      expect(embedOptionsOf(searchParams)).toEqual(options);
    }
  );

  it("follows the reader's theme in English when it asks for nothing known", () => {
    const fallback = { theme: "auto", lang: "en" };

    expect(embedOptionsOf(new URLSearchParams())).toEqual(fallback);
    expect(embedOptionsOf(new URLSearchParams("theme=neon&lang=de"))).toEqual(
      fallback
    );
  });
});
