/**
 * Cards with two parts printed on one side, as Scryfall's API answers them, trimmed to the fields
 * the mapper reads. Read 2026-12-20 with `GET /cards/named`. Scryfall gives such a card no
 * `oracle_text` of its own: the text is on its parts (`card_faces`).
 *
 * @module deck/fixtures/two-part-cards
 */
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A creature with an adventure (CR 716). */
export const BONECRUSHER_GIANT: ScryfallCard = {
  id: "09fd2d9c-1793-4beb-a3fb-7a869f660cd4",
  name: "Bonecrusher Giant // Stomp",
  layout: "adventure",
  mana_cost: "{2}{R} // {1}{R}",
  cmc: 3,
  type_line: "Creature — Giant // Instant — Adventure",
  color_identity: ["R"],
  card_faces: [
    {
      name: "Bonecrusher Giant",
      mana_cost: "{2}{R}",
      type_line: "Creature — Giant",
      oracle_text:
        "Whenever this creature becomes the target of a spell, this creature deals 2 damage to that spell's controller.",
    },
    {
      name: "Stomp",
      mana_cost: "{1}{R}",
      type_line: "Instant — Adventure",
      oracle_text:
        "Damage can't be prevented this turn. Stomp deals 2 damage to any target.",
    },
  ],
};

/** A split card whose first half is removal (CR 709). */
export const CUT_RIBBONS: ScryfallCard = {
  id: "c6f61e2b-e93b-4dda-95cf-9d0ff198c0a6",
  name: "Cut // Ribbons",
  layout: "split",
  mana_cost: "{1}{R} // {X}{B}{B}",
  cmc: 4,
  type_line: "Sorcery // Sorcery",
  color_identity: ["B", "R"],
  card_faces: [
    {
      name: "Cut",
      mana_cost: "{1}{R}",
      type_line: "Sorcery",
      oracle_text: "Cut deals 4 damage to target creature.",
    },
    {
      name: "Ribbons",
      mana_cost: "{X}{B}{B}",
      type_line: "Sorcery",
      oracle_text:
        "Aftermath (Cast this spell only from your graveyard. Then exile it.)\nEach opponent loses X life.",
    },
  ],
};

/** A land with an adventure (CR 716) that always enters tapped. */
export const MIDGAR: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000301",
  name: "Midgar, City of Mako // Reactor Raid",
  layout: "adventure",
  mana_cost: "{2}{B}",
  cmc: 0,
  type_line: "Land — Town // Sorcery — Adventure",
  color_identity: ["B"],
  card_faces: [
    {
      name: "Midgar, City of Mako",
      mana_cost: "",
      type_line: "Land — Town",
      oracle_text: "This land enters tapped.\n{T}: Add {B}.",
    },
    {
      name: "Reactor Raid",
      mana_cost: "{2}{B}",
      type_line: "Sorcery — Adventure",
      oracle_text:
        "You may sacrifice an artifact or creature. If you do, draw two cards. (Then exile this card. You may play the land later from exile.)",
    },
  ],
};
