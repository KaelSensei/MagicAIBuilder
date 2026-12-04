/**
 * Scryfall's `POST /cards/collection` answers for one card of each
 * multi-face layout, and for the names Magic Online and this app write for
 * them, recorded on 2026-12-04 from https://api.scryfall.com/cards/collection
 * with `{ "name": … }` identifiers.
 *
 * What the recording shows, and the round-trip test relies on: a name
 * resolves a multi-face card by its first face only (`Fire` finds `Fire //
 * Ice`); the full name (`Fire // Ice`) and Magic Online's bare slash
 * (`Fire/Ice`, `Bonecrusher Giant/Stomp`) are not found; a card whose own
 * name holds a slash (`Summon: Choco/Mog`, FIN 35) is found by that name,
 * and not by the part before its slash. Each card keeps the fields the
 * import reads: id, name, layout, type line, mana value, colour identity and
 * face names.
 *
 * @module scryfall/fixtures/layout-collection-v1
 */
import type { ScryfallCard } from "@/lib/scryfall/types";

const FIRE_ICE: ScryfallCard = {
  id: "18303862-4726-4136-814f-157aa7006579",
  name: "Fire // Ice",
  layout: "split",
  type_line: "Instant // Instant",
  cmc: 4,
  color_identity: ["R", "U"],
  card_faces: [{ name: "Fire" }, { name: "Ice" }],
};

const BONECRUSHER_GIANT: ScryfallCard = {
  id: "b5b71cd2-de35-451f-b16e-2e3936169407",
  name: "Bonecrusher Giant // Stomp",
  layout: "adventure",
  type_line: "Creature — Giant // Instant — Adventure",
  cmc: 3,
  color_identity: ["R"],
  card_faces: [{ name: "Bonecrusher Giant" }, { name: "Stomp" }],
};

const AKKI_LAVARUNNER: ScryfallCard = {
  id: "6ee6cd34-c117-4d7e-97d1-8f8464bfaac8",
  name: "Akki Lavarunner // Tok-Tok, Volcano Born",
  layout: "flip",
  type_line: "Creature — Goblin Warrior // Legendary Creature — Goblin Shaman",
  cmc: 4,
  color_identity: ["R"],
  card_faces: [{ name: "Akki Lavarunner" }, { name: "Tok-Tok, Volcano Born" }],
};

const DELVER_OF_SECRETS: ScryfallCard = {
  id: "6904ea20-e504-47da-95a0-08739fdde260",
  name: "Delver of Secrets // Insectile Aberration",
  layout: "transform",
  type_line: "Creature — Human Wizard // Creature — Human Insect",
  cmc: 1,
  color_identity: ["U"],
  card_faces: [{ name: "Delver of Secrets" }, { name: "Insectile Aberration" }],
};

const ESIKA: ScryfallCard = {
  id: "f6cd7465-9dd0-473c-ac5e-dd9e2f22f5f6",
  name: "Esika, God of the Tree // The Prismatic Bridge",
  layout: "modal_dfc",
  type_line: "Legendary Creature — God // Legendary Enchantment",
  cmc: 3,
  color_identity: ["B", "G", "R", "U", "W"],
  card_faces: [
    { name: "Esika, God of the Tree" },
    { name: "The Prismatic Bridge" },
  ],
};

const BRUNA: ScryfallCard = {
  id: "6fccdb60-5fce-4a6e-a709-b986f9a4b653",
  name: "Bruna, the Fading Light",
  layout: "meld",
  type_line: "Legendary Creature — Angel Horror",
  cmc: 7,
  color_identity: ["W"],
};

const SUMMON_CHOCO_MOG: ScryfallCard = {
  id: "00546117-018a-4286-bc20-b5446c5be56f",
  name: "Summon: Choco/Mog",
  layout: "saga",
  type_line: "Enchantment Creature — Saga Bird Moogle",
  cmc: 3,
  color_identity: ["W"],
};

/** The recorded answer to each identifier name, or `null` when Scryfall listed it in `not_found`. */
export const LAYOUT_COLLECTION_RECORDED: ReadonlyMap<
  string,
  ScryfallCard | null
> = new Map([
  ["Fire", FIRE_ICE],
  ["Fire // Ice", null],
  ["Fire/Ice", null],
  ["Bonecrusher Giant", BONECRUSHER_GIANT],
  ["Bonecrusher Giant/Stomp", null],
  ["Akki Lavarunner", AKKI_LAVARUNNER],
  ["Delver of Secrets", DELVER_OF_SECRETS],
  ["Esika, God of the Tree", ESIKA],
  ["Bruna, the Fading Light", BRUNA],
  ["Summon: Choco/Mog", SUMMON_CHOCO_MOG],
  ["Summon: Choco", null],
]);
