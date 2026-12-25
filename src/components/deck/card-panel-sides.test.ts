import { describe, expect, it } from "vitest";
import type { LocalizedCardText } from "@/lib/scryfall/localized";
import { aDeckCard } from "@/test/builders/card";
import { cardPanelSides } from "./card-panel-sides";

const FIRE_ICE = aDeckCard({
  name: "Fire // Ice",
  manaCost: "{1}{R} // {1}{U}",
  typeLine: "Instant // Instant",
  oracleText: "Fire deals 2 damage. // Tap target permanent.",
  imageUri: "fire-ice.webp",
});

const DELVER = aDeckCard({
  name: "Delver of Secrets // Insectile Aberration",
  imageUri: "delver.webp",
  cardFaces: [
    {
      name: "Delver of Secrets",
      manaCost: "{U}",
      typeLine: "Creature — Human Wizard",
      oracleText: "Look at the top card.",
      imageUri: "delver.webp",
      artCropUri: "",
    },
    {
      name: "Insectile Aberration",
      manaCost: "",
      typeLine: "Creature — Human Insect",
      oracleText: "Flying",
      imageUri: "aberration.webp",
      artCropUri: "",
    },
  ],
});

const inFrench = (text: Partial<LocalizedCardText>): LocalizedCardText => ({
  name: "",
  typeLine: "",
  oracleText: "",
  imageUri: "",
  isLocalized: true,
  ...text,
});

const names = (sides: ReturnType<typeof cardPanelSides>) =>
  sides.map(({ parts }) => parts.map(({ name }) => name));

describe("the sides of a card in the panel", () => {
  it("are one side with both parts for a split card (CR 709)", () => {
    expect(cardPanelSides(FIRE_ICE, null)).toEqual([
      {
        imageUri: "fire-ice.webp",
        parts: [
          {
            name: "Fire",
            manaCost: "{1}{R}",
            typeLine: "Instant",
            oracleText: "Fire deals 2 damage.",
          },
          {
            name: "Ice",
            manaCost: "{1}{U}",
            typeLine: "Instant",
            oracleText: "Tap target permanent.",
          },
        ],
      },
    ]);
  });

  it("leave a part blank where a row saved before 2026-12-20 kept no text", () => {
    const [side] = cardPanelSides({ ...FIRE_ICE, oracleText: "" }, null);
    expect(side.parts.map(({ oracleText }) => oracleText)).toEqual(["", ""]);
  });

  it("are two for a double-faced card (CR 712.1), each with its image", () => {
    const sides = cardPanelSides(DELVER, null);
    expect(names(sides)).toEqual([
      ["Delver of Secrets"],
      ["Insectile Aberration"],
    ]);
    expect(sides.map(({ imageUri }) => imageUri)).toEqual([
      "delver.webp",
      "aberration.webp",
    ]);
  });

  it("take the front's text and image, and the back's name, from the translated printing", () => {
    const [front, back] = cardPanelSides(
      DELVER,
      inFrench({
        name: "Fouilleur de secrets",
        backName: "Aberration insectile",
        typeLine: "Créature : humain et sorcier",
        oracleText: "Regardez la carte du dessus.",
        imageUri: "delver-fr.webp",
      })
    );
    expect(front).toEqual({
      imageUri: "delver-fr.webp",
      parts: [
        expect.objectContaining({
          name: "Fouilleur de secrets",
          manaCost: "{U}",
          typeLine: "Créature : humain et sorcier",
          oracleText: "Regardez la carte du dessus.",
        }),
      ],
    });
    expect(back.parts[0]).toMatchObject({
      name: "Aberration insectile",
      oracleText: "Flying",
    });
  });

  it("keep the English where the translation is blank", () => {
    const sol = aDeckCard({
      name: "Sol Ring",
      typeLine: "Artifact",
      oracleText: "{T}: Add {C}{C}.",
      imageUri: "sol.webp",
    });
    expect(cardPanelSides(sol, inFrench({ name: "Anneau solaire" }))).toEqual([
      {
        imageUri: "sol.webp",
        parts: [
          {
            name: "Anneau solaire",
            manaCost: "",
            typeLine: "Artifact",
            oracleText: "{T}: Add {C}{C}.",
          },
        ],
      },
    ]);
  });
});
