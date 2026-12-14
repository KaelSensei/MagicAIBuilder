/** The jobs a card does in a Commander deck (I-76 slice 1, requirements 3.1 and 3.2). */
import { describe, expect, it } from "vitest";
import { SLOT_ROLE_EXAMPLES } from "./fixtures/slot-role-cards";
import { SLOT_ROLES, slotRolesOf, type RoleCard } from "./slot-roles";

/** An instant with the given text, for a rule one real card does not isolate. */
function spell(oracle_text: string, type_line = "Instant"): RoleCard {
  return { type_line, oracle_text, keywords: [] };
}

const rolesOf = (card: RoleCard) => slotRolesOf(card).map(({ role }) => role);

describe("the slot roles of real cards", () => {
  it.each(
    SLOT_ROLE_EXAMPLES.map(
      ({ card, roles }) => [card.name, roles, card] as const
    )
  )("%s: %j", (_name, roles, card) => {
    expect(rolesOf(card)).toEqual(roles);
  });

  it("covers each role with at least five cards", () => {
    for (const role of SLOT_ROLES) {
      const examples = SLOT_ROLE_EXAMPLES.filter(({ roles }) =>
        roles.includes(role)
      );
      expect(examples.length, role).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("what a role shows and what it ignores", () => {
  it("shows the line of the card that gave each role, as printed", () => {
    expect(
      slotRolesOf(
        spell("Flying\nWhen this creature enters, draw two cards.", "Creature")
      )
    ).toEqual([
      { role: "cardDraw", line: "When this creature enters, draw two cards." },
    ]);
  });

  it("gives a role once, however many lines earn it", () => {
    expect(
      rolesOf(spell("Destroy target creature.\nCounter target spell."))
    ).toEqual(["targetedInteraction"]);
  });

  it("does not read reminder text", () => {
    expect(
      rolesOf(spell("Cycling {2} ({2}, Discard this card: Draw two cards.)"))
    ).toEqual([]);
  });

  it("does not call a flicker or a rescue of your own card interaction", () => {
    expect(
      rolesOf(
        spell(
          "Exile target creature you control, then return it to the battlefield under your control."
        )
      )
    ).toEqual([]);
    expect(
      rolesOf(
        spell("Return target creature card from your graveyard to your hand.")
      )
    ).toEqual([]);
  });

  it("does not call a creature's own hexproof protection, since it shields nothing else", () => {
    expect(
      rolesOf(spell("Hexproof\nThis creature can't be blocked.", "Creature"))
    ).toEqual([]);
  });

  it("reads both faces of a card, but no land face", () => {
    const face = (type_line: string, oracle_text: string) => ({
      name: "Face",
      mana_cost: "",
      type_line,
      oracle_text,
    });

    expect(
      rolesOf({
        type_line: "Instant // Instant",
        keywords: [],
        card_faces: [
          face("Instant", "Destroy target creature."),
          face("Instant", "Draw two cards."),
        ],
      })
    ).toEqual(["cardDraw", "targetedInteraction"]);
    expect(
      rolesOf({
        type_line: "Instant // Land",
        keywords: [],
        card_faces: [
          face("Instant", "You gain 3 life."),
          face("Land", "{T}: Add {W}."),
        ],
      })
    ).toEqual([]);
  });
});
