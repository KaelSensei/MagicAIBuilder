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
  id: "8a837256-6bb4-4a60-962d-d2793548d26c",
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

/** A creature that draws a card, with an adventure (CR 716) that does no job. */
export const WOODLAND_ACOLYTE: ScryfallCard = {
  id: "b9f10623-4783-4773-b9c8-a5a2bcfdb5d9",
  name: "Woodland Acolyte // Mend the Wilds",
  layout: "adventure",
  mana_cost: "{2}{W} // {G}",
  cmc: 3,
  type_line: "Creature — Human Cleric // Instant — Adventure",
  color_identity: ["G", "W"],
  card_faces: [
    {
      name: "Woodland Acolyte",
      mana_cost: "{2}{W}",
      type_line: "Creature — Human Cleric",
      oracle_text: "When this creature enters, draw a card.",
    },
    {
      name: "Mend the Wilds",
      mana_cost: "{G}",
      type_line: "Instant — Adventure",
      oracle_text:
        "Put target permanent card from your graveyard on top of your library. (Then exile this card. You may cast the creature later from exile.)",
    },
  ],
};

/** A creature whose adventure (CR 716) destroys a creature. */
export const MURDEROUS_RIDER: ScryfallCard = {
  id: "80fffad3-2486-4350-8dff-54a215ebfc28",
  name: "Murderous Rider // Swift End",
  layout: "adventure",
  mana_cost: "{1}{B}{B} // {1}{B}{B}",
  cmc: 3,
  type_line: "Creature — Zombie Knight // Instant — Adventure",
  color_identity: ["B"],
  card_faces: [
    {
      name: "Murderous Rider",
      mana_cost: "{1}{B}{B}",
      type_line: "Creature — Zombie Knight",
      oracle_text:
        "Lifelink\nWhen this creature dies, put it on the bottom of its owner's library.",
    },
    {
      name: "Swift End",
      mana_cost: "{1}{B}{B}",
      type_line: "Instant — Adventure",
      oracle_text:
        "Destroy target creature or planeswalker. You lose 2 life. (Then exile this card. You may cast the creature later from exile.)",
    },
  ],
};

/** A flip card (CR 710): its second half has no mana cost. */
export const BUDOKA_GARDENER: ScryfallCard = {
  id: "58164521-aeec-43fc-9db9-d595432dea6f",
  name: "Budoka Gardener // Dokai, Weaver of Life",
  layout: "flip",
  mana_cost: "{1}{G}",
  cmc: 2,
  type_line: "Creature — Human Monk // Legendary Creature — Human Monk",
  color_identity: ["G"],
  card_faces: [
    {
      name: "Budoka Gardener",
      mana_cost: "{1}{G}",
      type_line: "Creature — Human Monk",
      oracle_text:
        "{T}: You may put a land card from your hand onto the battlefield. If you control ten or more lands, flip this creature.",
    },
    {
      name: "Dokai, Weaver of Life",
      mana_cost: "",
      type_line: "Legendary Creature — Human Monk",
      oracle_text:
        "{4}{G}{G}, {T}: Create an X/X green Elemental creature token, where X is the number of lands you control.",
    },
  ],
};

/** A preparation card (CR 723): a creature with a spell printed beside it. */
export const ADVENTUROUS_EATER: ScryfallCard = {
  id: "d40cc7da-c731-418e-8547-7033d1939450",
  name: "Adventurous Eater // Have a Bite",
  layout: "prepare",
  mana_cost: "{2}{B} // {B}",
  cmc: 3,
  type_line: "Creature — Human Warlock // Sorcery",
  color_identity: ["B"],
  card_faces: [
    {
      name: "Adventurous Eater",
      mana_cost: "{2}{B}",
      type_line: "Creature — Human Warlock",
      oracle_text:
        "This creature enters prepared. (While it's prepared, you may cast a copy of its spell. Doing so unprepares it.)",
    },
    {
      name: "Have a Bite",
      mana_cost: "{B}",
      type_line: "Sorcery",
      oracle_text: "Put a +1/+1 counter on target creature. You gain 1 life.",
    },
  ],
};
