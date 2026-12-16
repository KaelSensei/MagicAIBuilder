import { describe, expect, it } from "vitest";
import {
  publicDeckStructuredData,
  type StructuredDeck,
} from "./deck-structured-data";

const URL = "https://magicaibuilder.example/deck/deck-1";

const ATRAXA = {
  name: "Atraxa, Praetors' Voice",
  isCommander: true,
  isPartner: false,
  category: "Commander",
};

const SOL_RING = {
  name: "Sol Ring",
  isCommander: false,
  isPartner: false,
  category: "Ramp",
};

const PUBLIC_DECK: StructuredDeck = {
  isOwner: false,
  name: "Superfriends",
  updatedAt: "2026-11-19T12:00:00.000Z",
  cards: [SOL_RING, ATRAXA],
};

describe("structured data of a public deck page (I-92)", () => {
  it("describes a public deck by its name, its commander and its update date", () => {
    expect(publicDeckStructuredData(PUBLIC_DECK, URL)).toEqual({
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: "Superfriends",
      url: URL,
      dateModified: "2026-11-19T12:00:00.000Z",
      about: [{ "@type": "Thing", name: "Atraxa, Praetors' Voice" }],
    });
  });

  it("names the partner beside the commander, as the page does", () => {
    const partner = {
      name: "Thrasios, Triton Hero",
      isCommander: false,
      isPartner: true,
      category: "Commander",
    };

    const data = publicDeckStructuredData(
      { ...PUBLIC_DECK, cards: [partner, ATRAXA] },
      URL
    );

    expect(data?.about).toEqual([
      { "@type": "Thing", name: "Atraxa, Praetors' Voice" },
      { "@type": "Thing", name: "Thrasios, Triton Hero" },
    ]);
  });

  it("leaves out the commander of a deck that has none, rather than inventing one", () => {
    const data = publicDeckStructuredData(
      { ...PUBLIC_DECK, cards: [SOL_RING] },
      URL
    );

    expect(data).not.toHaveProperty("about");
  });

  it("leaves out an update date the page cannot show", () => {
    const data = publicDeckStructuredData(
      { ...PUBLIC_DECK, updatedAt: "not a date" },
      URL
    );

    expect(data).not.toHaveProperty("dateModified");
  });

  it("emits nothing for the owner's view, which may be a private deck", () => {
    expect(
      publicDeckStructuredData({ ...PUBLIC_DECK, isOwner: true }, URL)
    ).toBeNull();
  });

  it("carries no FAQ, rating, description or other field the page does not show", () => {
    const data = publicDeckStructuredData(PUBLIC_DECK, URL);

    expect(Object.keys(data ?? {}).sort()).toEqual(
      ["@context", "@type", "about", "dateModified", "name", "url"].sort()
    );
  });
});
