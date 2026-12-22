/**
 * A reversible card taken as its front side.
 *
 * Solitary: the function is pure. The card is the one recorded from Scryfall.
 */
import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { RECORDED_CATALOG_CARDS } from "./fixtures/catalog-cards-v1";
import { frontOfReversible } from "./reversible";

const { card_faces: SIDES, ...PRINTING } = RECORDED_CATALOG_CARDS.reversible;

describe("frontOfReversible", () => {
  it("gives the front side's name, text and image in the same printing, on one side", () => {
    const card = frontOfReversible(
      aScryfallCard({
        ...PRINTING,
        card_faces: SIDES.map((side) => ({ ...side, cmc: 5 })),
      })
    );

    expect(card).toMatchObject({
      id: PRINTING.id,
      set: "sld",
      name: "Conjurer's Closet",
      layout: "normal",
      type_line: "Artifact",
      cmc: 5,
      mana_cost: "{5}",
      oracle_text: SIDES[0].oracle_text,
      image_uris: SIDES[0].image_uris,
    });
    expect(card).not.toHaveProperty("card_faces");
  });

  it("reads a side without a type line or mana value as none", () => {
    expect(
      frontOfReversible(
        aScryfallCard({
          layout: "reversible_card",
          card_faces: [{ name: "Opt" }, { name: "Opt" }],
        })
      )
    ).toMatchObject({ name: "Opt", type_line: "", cmc: 0 });
  });

  it.each([
    aScryfallCard({ name: "Sol Ring", layout: "normal" }),
    aScryfallCard({ name: "Opt // Opt", layout: "reversible_card" }),
    aScryfallCard({
      name: "Delver of Secrets // Insectile Aberration",
      layout: "transform",
      card_faces: [
        { name: "Delver of Secrets" },
        { name: "Insectile Aberration" },
      ],
    }),
  ])("leaves $name, $layout, as it is", (card) => {
    expect(frontOfReversible(card)).toBe(card);
  });
});
