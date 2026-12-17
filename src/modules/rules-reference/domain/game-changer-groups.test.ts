/** The Game Changers grouped under Wizards' categories, as the Game Changers tab shows them. */
import { describe, expect, it } from "vitest";
import { GAME_CHANGER_CATEGORIES } from "@/modules/format-rules";
import { groupGameChangers } from "./game-changer-groups";

interface Card {
  readonly name: string;
  readonly lang?: string;
}

const card = (name: string, lang?: string): Card => ({ name, lang });
const byName = (c: Card) => c.name;

describe("groupGameChangers", () => {
  it("has no group for an empty list", () => {
    expect(groupGameChangers([], byName, GAME_CHANGER_CATEGORIES)).toEqual([]);
  });

  it("puts each card under its Wizards category, the groups in Wizards' order", () => {
    const groups = groupGameChangers(
      [card("Mana Vault"), card("Thassa's Oracle"), card("Demonic Tutor")],
      byName,
      GAME_CHANGER_CATEGORIES
    );

    expect(groups.map(({ id, cards }) => [id, cards.map(byName)])).toEqual([
      ["tutors", ["Demonic Tutor"]],
      ["permanentFastMana", ["Mana Vault"]],
      ["comboPieces", ["Thassa's Oracle"]],
    ]);
  });

  it("keeps the input order inside a group and hands back the very same cards", () => {
    const vampiric = card("Vampiric Tutor", "fr");
    const groups = groupGameChangers(
      [vampiric, card("Demonic Tutor")],
      byName,
      GAME_CHANGER_CATEGORIES
    );

    expect(groups[0]?.cards[0]).toBe(vampiric);
    expect(groups[0]?.cards.map(byName)).toEqual([
      "Vampiric Tutor",
      "Demonic Tutor",
    ]);
  });

  it("puts a card in no category in a last group, other", () => {
    const groups = groupGameChangers(
      [card("Some New Card"), card("Rhystic Study")],
      byName,
      GAME_CHANGER_CATEGORIES
    );

    expect(groups.map(({ id, cards }) => [id, cards.map(byName)])).toEqual([
      ["resourceAdvantage", ["Rhystic Study"]],
      ["other", ["Some New Card"]],
    ]);
  });
});
