/**
 * Real cards and the slot roles a player would give them, for `slot-roles.test.ts` (I-76 slice 1).
 *
 * The texts are Scryfall's, read on 2026-12-14 with `POST /cards/collection`
 * (https://scryfall.com/docs/api/cards/collection), cut down to the fields the roles read. The
 * roles are ours, from the definitions of `docs/product/guides/commander-deckbuilding-by-bracket.md`
 * ("The roles of a Commander deck" and the Command Zone table).
 *
 * @module deck/fixtures/slot-role-cards
 */
import type { RoleCard, SlotRole } from "@/lib/deck/slot-roles";

/** One card and its roles, in the order `SLOT_ROLES` lists them. */
export interface SlotRoleExample {
  readonly card: RoleCard & { readonly name: string };
  readonly roles: readonly SlotRole[];
}

export const SLOT_ROLE_EXAMPLES: readonly SlotRoleExample[] = [
  {
    card: {
      name: "Cultivate",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Sol Ring",
      type_line: "Artifact",
      keywords: [],
      oracle_text: "{T}: Add {C}{C}.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Llanowar Elves",
      type_line: "Creature — Elf Druid",
      keywords: [],
      oracle_text: "{T}: Add {G}.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Dark Ritual",
      type_line: "Instant",
      keywords: [],
      oracle_text: "Add {B}{B}{B}.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Goblin Electromancer",
      type_line: "Creature — Goblin Wizard",
      keywords: [],
      oracle_text: "Instant and sorcery spells you cast cost {1} less to cast.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Smothering Tithe",
      type_line: "Enchantment",
      keywords: ["Treasure"],
      oracle_text:
        "Whenever an opponent draws a card, that player may pay {2}. If the player doesn't, you create a Treasure token. (It's an artifact with \"{T}, Sacrifice this token: Add one mana of any color.\")",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Wild Growth",
      type_line: "Enchantment — Aura",
      keywords: ["Enchant"],
      oracle_text:
        "Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Exploration",
      type_line: "Enchantment",
      keywords: [],
      oracle_text: "You may play an additional land on each of your turns.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Nature's Lore",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "Search your library for a Forest card, put that card onto the battlefield, then shuffle.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Arcane Signet",
      type_line: "Artifact",
      keywords: [],
      oracle_text:
        "{T}: Add one mana of any color in your commander's color identity.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Burnished Hart",
      type_line: "Artifact Creature — Elk",
      keywords: [],
      oracle_text:
        "{3}, Sacrifice this creature: Search your library for up to two basic land cards, put them onto the battlefield tapped, then shuffle.",
    },
    roles: ["ramp"],
  },
  {
    card: {
      name: "Solemn Simulacrum",
      type_line: "Artifact Creature — Golem",
      keywords: [],
      oracle_text:
        "When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.\nWhen this creature dies, you may draw a card.",
    },
    roles: ["ramp", "cardDraw"],
  },
  {
    card: {
      name: "Mystic Remora",
      type_line: "Enchantment",
      keywords: ["Cumulative upkeep"],
      oracle_text:
        "Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhenever an opponent casts a noncreature spell, you may draw a card unless that player pays {4}.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Rhystic Study",
      type_line: "Enchantment",
      keywords: [],
      oracle_text:
        "Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Harmonize",
      type_line: "Sorcery",
      keywords: [],
      oracle_text: "Draw three cards.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Phyrexian Arena",
      type_line: "Enchantment",
      keywords: [],
      oracle_text:
        "At the beginning of your upkeep, you draw a card and lose 1 life.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Necropotence",
      type_line: "Enchantment",
      keywords: [],
      oracle_text:
        "Skip your draw step.\nWhenever you discard a card, exile that card from your graveyard.\nPay 1 life: Exile the top card of your library face down. Put that card into your hand at the beginning of your next end step.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Light Up the Stage",
      type_line: "Sorcery",
      keywords: ["Spectacle"],
      oracle_text:
        "Spectacle {R} (You may cast this spell for its spectacle cost rather than its mana cost if an opponent lost life this turn.)\nExile the top two cards of your library. Until the end of your next turn, you may play those cards.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Sylvan Library",
      type_line: "Enchantment",
      keywords: [],
      oracle_text:
        "At the beginning of your draw step, you may draw two additional cards. If you do, choose two cards in your hand drawn this turn. For each of those cards, pay 4 life or put the card on top of your library.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Night's Whisper",
      type_line: "Sorcery",
      keywords: [],
      oracle_text: "You draw two cards and lose 2 life.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Beast Whisperer",
      type_line: "Creature — Elf Druid",
      keywords: [],
      oracle_text: "Whenever you cast a creature spell, draw a card.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Ponder",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.",
    },
    roles: [],
  },
  {
    card: {
      name: "Faithless Looting",
      type_line: "Sorcery",
      keywords: ["Flashback"],
      oracle_text:
        "Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
    },
    roles: [],
  },
  {
    card: {
      name: "Swords to Plowshares",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Exile target creature. Its controller gains life equal to its power.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Counterspell",
      type_line: "Instant",
      keywords: [],
      oracle_text: "Counter target spell.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Beast Within",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Destroy target permanent. Its controller creates a 3/3 green Beast creature token.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Boomerang",
      type_line: "Instant",
      keywords: [],
      oracle_text: "Return target permanent to its owner's hand.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Diabolic Edict",
      type_line: "Instant",
      keywords: [],
      oracle_text: "Target player sacrifices a creature of their choice.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Lightning Bolt",
      type_line: "Instant",
      keywords: [],
      oracle_text: "Lightning Bolt deals 3 damage to any target.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Mulldrifter",
      type_line: "Creature — Elemental",
      keywords: ["Flying", "Evoke"],
      oracle_text:
        "Flying\nWhen this creature enters, draw two cards.\nEvoke {2}{U} (You may cast this spell for its evoke cost. If you do, it's sacrificed when it enters.)",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Chaos Warp",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "The owner of target permanent shuffles it into their library, then reveals the top card of their library. If it's a permanent card, they put it onto the battlefield.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Ravenous Chupacabra",
      type_line: "Creature — Beast Horror",
      keywords: [],
      oracle_text:
        "When this creature enters, destroy target creature an opponent controls.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Reality Shift",
      type_line: "Instant",
      keywords: ["Manifest"],
      oracle_text:
        "Exile target creature. Its controller manifests the top card of their library. (That player puts the top card of their library onto the battlefield face down as a 2/2 creature. If it's a creature card, it can be turned face up any time for its mana cost.)",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Toxic Deluge",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.",
    },
    roles: ["massInteraction"],
  },
  {
    card: {
      name: "Wrath of God",
      type_line: "Sorcery",
      keywords: [],
      oracle_text: "Destroy all creatures. They can't be regenerated.",
    },
    roles: ["massInteraction"],
  },
  {
    card: {
      name: "Cyclonic Rift",
      type_line: "Instant",
      keywords: ["Overload"],
      oracle_text:
        'Return target nonland permanent you don\'t control to its owner\'s hand.\nOverload {6}{U} (You may cast this spell for its overload cost. If you do, change "target" in its text to "each.")',
    },
    roles: ["targetedInteraction", "massInteraction"],
  },
  {
    card: {
      name: "Bane of Progress",
      type_line: "Creature — Elemental",
      keywords: [],
      oracle_text:
        "When this creature enters, destroy all artifacts and enchantments. Put a +1/+1 counter on this creature for each permanent destroyed this way.",
    },
    roles: ["massInteraction"],
  },
  {
    card: {
      name: "Blasphemous Act",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "This spell costs {1} less to cast for each creature on the battlefield.\nBlasphemous Act deals 13 damage to each creature.",
    },
    roles: ["massInteraction"],
  },
  {
    card: {
      name: "Farewell",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "Choose one or more —\n• Exile all artifacts.\n• Exile all creatures.\n• Exile all enchantments.\n• Exile all graveyards.",
    },
    roles: ["massInteraction"],
  },
  {
    card: {
      name: "Evacuation",
      type_line: "Instant",
      keywords: [],
      oracle_text: "Return all creatures to their owners' hands.",
    },
    roles: ["massInteraction"],
  },
  {
    card: {
      name: "Damnation",
      type_line: "Sorcery",
      keywords: [],
      oracle_text: "Destroy all creatures. They can't be regenerated.",
    },
    roles: ["massInteraction"],
  },
  {
    card: {
      name: "Heroic Intervention",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Permanents you control gain hexproof and indestructible until end of turn.",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Teferi's Protection",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Until your next turn, your life total can't change and you gain protection from everything. All permanents you control phase out. (While they're phased out, they're treated as though they don't exist. They phase in before you untap during your untap step.)\nExile Teferi's Protection.",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Swiftfoot Boots",
      type_line: "Artifact — Equipment",
      keywords: ["Equip"],
      oracle_text:
        "Equipped creature has hexproof and haste. (It can't be the target of spells or abilities your opponents control. It can attack and {T} no matter when it came under your control.)\nEquip {1} ({1}: Attach to target creature you control. Equip only as a sorcery.)",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Lightning Greaves",
      type_line: "Artifact — Equipment",
      keywords: ["Equip"],
      oracle_text:
        "Equipped creature has haste and shroud. (It can't be the target of spells or abilities.)\nEquip {0}",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Mother of Runes",
      type_line: "Creature — Human Cleric",
      keywords: [],
      oracle_text:
        "{T}: Target creature you control gains protection from the color of your choice until end of turn.",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Tamiyo's Safekeeping",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Target permanent you control gains hexproof and indestructible until end of turn. You gain 2 life. (A permanent with hexproof and indestructible can't be the target of spells or abilities your opponents control. Damage and effects that say \"destroy\" don't destroy it.)",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Grand Abolisher",
      type_line: "Creature — Human Cleric",
      keywords: [],
      oracle_text:
        "During your turn, your opponents can't cast spells or activate abilities of artifacts, creatures, or enchantments.",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Demonic Tutor",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "Search your library for a card, put that card into your hand, then shuffle.",
    },
    roles: ["tutor"],
  },
  {
    card: {
      name: "Enlightened Tutor",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Search your library for an artifact or enchantment card, reveal it, then shuffle and put that card on top.",
    },
    roles: ["tutor"],
  },
  {
    card: {
      name: "Worldly Tutor",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Search your library for a creature card, reveal it, then shuffle and put the card on top.",
    },
    roles: ["tutor"],
  },
  {
    card: {
      name: "Chord of Calling",
      type_line: "Instant",
      keywords: ["Convoke"],
      oracle_text:
        "Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)\nSearch your library for a creature card with mana value X or less, put it onto the battlefield, then shuffle.",
    },
    roles: ["tutor"],
  },
  {
    card: {
      name: "Diabolic Intent",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "As an additional cost to cast this spell, sacrifice a creature.\nSearch your library for a card, put that card into your hand, then shuffle.",
    },
    roles: ["tutor"],
  },
  {
    card: {
      name: "Fierce Guardianship",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "If you control a commander, you may cast this spell without paying its mana cost.\nCounter target noncreature spell.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Grizzly Bears",
      type_line: "Creature — Bear",
      keywords: [],
      oracle_text: "",
    },
    roles: [],
  },
  {
    card: {
      name: "Invisible Stalker",
      type_line: "Creature — Human Rogue",
      keywords: ["Hexproof"],
      oracle_text:
        "Hexproof (This creature can't be the target of spells or abilities your opponents control.)\nThis creature can't be blocked.",
    },
    roles: [],
  },
  {
    card: {
      name: "Talrand, Sky Summoner",
      type_line: "Legendary Creature — Merfolk Wizard",
      keywords: [],
      oracle_text:
        "Whenever you cast an instant or sorcery spell, create a 2/2 blue Drake creature token with flying.",
    },
    roles: [],
  },
  {
    card: {
      name: "Command Tower",
      type_line: "Land",
      keywords: [],
      oracle_text:
        "{T}: Add one mana of any color in your commander's color identity.",
    },
    roles: [],
  },
  {
    card: {
      name: "Craterhoof Behemoth",
      type_line: "Creature — Beast",
      keywords: ["Haste"],
      oracle_text:
        "Haste\nWhen this creature enters, creatures you control gain trample and get +X/+X until end of turn, where X is the number of creatures you control.",
    },
    roles: [],
  },
  {
    card: {
      name: "Blood Artist",
      type_line: "Creature — Vampire",
      keywords: [],
      oracle_text:
        "Whenever this creature or another creature dies, target player loses 1 life and you gain 1 life.",
    },
    roles: [],
  },
  {
    card: {
      name: "Evolving Wilds",
      type_line: "Land",
      keywords: [],
      oracle_text:
        "{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.",
    },
    roles: [],
  },
  {
    card: {
      name: "Bala Ged Recovery // Bala Ged Sanctuary",
      type_line: "Sorcery // Land",
      keywords: [],
      card_faces: [
        {
          name: "Bala Ged Recovery",
          type_line: "Sorcery",
          oracle_text: "Return target card from your graveyard to your hand.",
          mana_cost: "{2}{G}",
        },
        {
          name: "Bala Ged Sanctuary",
          type_line: "Land",
          oracle_text: "This land enters tapped.\n{T}: Add {G}.",
          mana_cost: "",
        },
      ],
    },
    roles: [],
  },
  {
    card: {
      name: "Sign in Blood",
      type_line: "Sorcery",
      keywords: [],
      oracle_text: "Target player draws two cards and loses 2 life.",
    },
    roles: ["cardDraw"],
  },
  {
    card: {
      name: "Brainstorm",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Draw three cards, then put two cards from your hand on top of your library in any order.",
    },
    roles: [],
  },
  {
    card: {
      name: "Snakeskin Veil",
      type_line: "Instant",
      keywords: [],
      oracle_text:
        "Put a +1/+1 counter on target creature you control. It gains hexproof until end of turn. (It can't be the target of spells or abilities your opponents control.)",
    },
    roles: ["protection"],
  },
  {
    card: {
      name: "Grave Pact",
      type_line: "Enchantment",
      keywords: [],
      oracle_text:
        "Whenever a creature you control dies, each other player sacrifices a creature of their choice.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Fleshbag Marauder",
      type_line: "Creature — Zombie Warrior",
      keywords: [],
      oracle_text:
        "When this creature enters, each player sacrifices a creature of their choice.",
    },
    roles: ["targetedInteraction"],
  },
  {
    card: {
      name: "Black Sun's Zenith",
      type_line: "Sorcery",
      keywords: [],
      oracle_text:
        "Put X -1/-1 counters on each creature. Shuffle Black Sun's Zenith into its owner's library.",
    },
    roles: ["massInteraction"],
  },
];
