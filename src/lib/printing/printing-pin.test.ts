/** Which pin a card's name finds (I-57 slice 11): solitary, the names decks and decklists write. */
import { describe, expect, it } from "vitest";
import { pinFinder } from "./printing-pin";

const pin = (cardName: string) => ({ cardName, scryfallId: `${cardName} id` });

describe("pinFinder", () => {
  const find = pinFinder([
    pin("Emeritus of Conflict // Lightning Bolt"),
    pin("Lightning Bolt"),
    pin("Smelt // Herd // Saw"),
    pin("Smelt"),
    pin("Delver of Secrets // Insectile Aberration"),
    pin("Lim-Dûl's Vault"),
  ]);

  it.each([
    [
      "Delver of Secrets // Insectile Aberration",
      "Delver of Secrets // Insectile Aberration",
    ],
    ["Delver of Secrets", "Delver of Secrets // Insectile Aberration"],
    ["Lightning Bolt", "Lightning Bolt"],
    ["Lightning Bolt // Lightning Bolt", "Lightning Bolt"],
    ["Smelt", "Smelt"],
    ["Smelt // Herd // Saw", "Smelt // Herd // Saw"],
    ["lim-dûl’s vault", "Lim-Dûl's Vault"],
  ])("finds for %s the pin of %s", (name, cardName) => {
    expect(find(name)?.cardName).toBe(cardName);
  });

  it.each(["Insectile Aberration", "Herd", "Shock"])(
    "finds none for %s",
    (name) => expect(find(name)).toBeUndefined()
  );
});
