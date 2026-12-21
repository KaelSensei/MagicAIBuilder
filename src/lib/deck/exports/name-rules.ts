/**
 * The name each export target reads for a card whose Scryfall name joins
 * several faces (I-50 requirement 2.5).
 *
 * Deck interchange. A deck card stores Scryfall's full name, such as
 * `Fire // Ice`; its layout comes from the export context (`contract.ts`),
 * read from Scryfall by the card's printing. Each target spells a multi-face
 * card its own way, and a name its client cannot read becomes a missing card
 * on import. This module holds one rule per target and layout, as data: how the
 * name is written, and whether the rule was read in the source code of a
 * program that reads the target's file, or, for the app's own plain text,
 * proven by the app's own import (`verified`). An unverified rule waits
 * for a person to import the target's `layouts-v1` fixture into its client
 * (the testing strategy's client acceptance check). A card the context has no
 * layout for, a normal layout or a layout outside {@link MULTI_NAME_LAYOUTS}
 * keeps its full name. Not responsible for: reading the context (the export
 * dialog), printings or set codes (slice 1), Arena codes
 * (slice 3), MTGO's `CatID` (`mtgo.ts`) and command-zone placement (slice 6).
 *
 * @module deck/exports/name-rules
 */
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { ExportContext, ExportTarget } from "./contract";

/**
 * The Scryfall layouts whose card has more than one name (I-50 requirement
 * 2.5), as Scryfall's `layout` field spells them. Scryfall names a meld card
 * by its own face alone (`Bruna, the Fading Light`,
 * https://scryfall.com/card/inr/14/bruna-the-fading-light, read 2026-12-04):
 * its back is half of an oversized face (CR 713.1), so every rule keeps its
 * name; it is listed so each target states that rule. Aftermath and Room
 * cards are `split` on Scryfall (`Commit // Memory`,
 * https://scryfall.com/card/lcc/147/commit-memory, and `Bottomless Pool //
 * Locker Room`, https://scryfall.com/card/dsk/43/bottomless-pool-locker-room,
 * both read 2026-12-04).
 */
export const MULTI_NAME_LAYOUTS = [
  "split",
  "adventure",
  "flip",
  "transform",
  "modal_dfc",
  "meld",
] as const;

/** One layout of {@link MULTI_NAME_LAYOUTS}. */
export type MultiNameLayout = (typeof MULTI_NAME_LAYOUTS)[number];

/**
 * How a target writes a multi-face card's name:
 *
 * - `fullName`: Scryfall's full name, as stored (`Fire // Ice`).
 * - `frontFace`: the first face's name alone (`Delver of Secrets`). In a deck,
 *   a double-faced card has only its front face's characteristics (CR
 *   712.8a), a flip card its normal ones (CR 710.2) and an adventurer card its
 *   normal ones (CR 716.4), so that face's name identifies the card.
 * - `slashJoined`: the faces joined by a bare slash (`Fire/Ice`). A split
 *   card has two names (CR 709.4a), so neither half alone is the card.
 */
export type NameForm = "fullName" | "frontFace" | "slashJoined";

/** One target's rule for one layout. */
export interface NameRule {
  /** How the target writes the name; see {@link NameForm}. */
  readonly form: NameForm;
  /**
   * True when the rule was read in the source code of a program that reads
   * the target's file, or, for the app's own plain text, proven by the
   * app's import (`deck-import.roundtrip.test.ts`); false until a person
   * imports the target's `layouts-v1` fixture and records it (I-50
   * requirement 2.5).
   */
  readonly verified: boolean;
}

/** A target's rule for every multi-face layout. */
export type LayoutNameRules = Readonly<Record<MultiNameLayout, NameRule>>;

/** Scryfall's separator between the faces of a multi-face card's name. */
const FACE_SEPARATOR = " // ";

const SPELLINGS: Readonly<Record<NameForm, (fullName: string) => string>> = {
  fullName: (fullName) => fullName,
  frontFace: (fullName) => fullName.split(FACE_SEPARATOR, 1)[0],
  slashJoined: (fullName) => fullName.split(FACE_SEPARATOR).join("/"),
};

/** No source found for the target: the full name, as every export wrote it. */
const UNVERIFIED_FULL_NAME: NameRule = { form: "fullName", verified: false };

/**
 * @param rule - the rule the target follows for every multi-face layout
 * @returns the same rule for each layout
 */
function sameRuleForEveryLayout(rule: NameRule): LayoutNameRules {
  return {
    split: rule,
    adventure: rule,
    flip: rule,
    transform: rule,
    modal_dfc: rule,
    meld: rule,
  };
}

/**
 * Magic Online `.dek`. Sources, read 2026-12-04:
 *
 * - XMage reads `.dek` files and turns MTGO's bare slash back into Scryfall's
 *   separator ("Refuse/Cooperate -> Refuse // Cooperate"):
 *   https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/importer/DekDeckImporter.java
 * - XMage's sample `.dek`, an MTGO export with real CatIDs, writes
 *   `Refuse/Cooperate` and `Dead/Gone` (split), `Murderous Rider`
 *   (adventure), `Nezumi Shortfang` (flip: its CatID 21213 is the MTGO id of
 *   Scryfall's `Nezumi Shortfang // Stabwhisker the Odious`,
 *   https://scryfall.com/card/chk/131/nezumi-shortfang-stabwhisker-the-odious),
 *   `Kessig Prowler` (transform) and `Riverglide Pathway` (modal
 *   double-faced):
 *   https://github.com/magefree/mage/blob/master/Mage.Tests/src/test/data/importer/testdeck.dek
 * - XMage looks every multi-face card but a split one up by its first face
 *   (`CardRepository.findCards`):
 *   https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/repository/CardRepository.java
 *
 * Meld: no MTGO sample. mtg.wtf's MTGO exporter says MTGO "knows everything
 * else by its front face alone"
 * (https://github.com/taw/magic-search-engine/blob/master/search-engine/lib/deck_exporter/mtgo.rb),
 * which is a deckbuilder's account, not a client's source. For a meld card
 * `frontFace` and `fullName` write the same name, since Scryfall names it by
 * its own face alone; the rule states `frontFace` as that source does.
 */
const MTGO_RULES: LayoutNameRules = {
  split: { form: "slashJoined", verified: true },
  adventure: { form: "frontFace", verified: true },
  flip: { form: "frontFace", verified: true },
  transform: { form: "frontFace", verified: true },
  modal_dfc: { form: "frontFace", verified: true },
  meld: { form: "frontFace", verified: false },
};

/**
 * Cockatrice `.cod`. Verified in Cockatrice's source, master 418ca28, read
 * 2026-12-06:
 *
 * - Cockatrice's card database is built from MTGJSON by its own Oracle tool.
 *   Split, aftermath, adventure and prepare cards become one card under the
 *   joined name; every other card with a back face (flip, transform, modal
 *   double-faced, meld) becomes one card per face, under that face's name
 *   (`OracleImporter`):
 *   https://github.com/Cockatrice/Cockatrice/blob/master/oracle/src/oracleimporter.cpp
 * - A `.cod` card is read by that name, as written
 *   (`InnerDecklistNode::readCardElement`):
 *   https://github.com/Cockatrice/Cockatrice/blob/master/libcockatrice_deck_list/libcockatrice/deck_list/tree/inner_deck_list_node.cpp
 *
 * mtg.wtf's Cockatrice exporter reads the same source the same way
 * (https://github.com/taw/magic-search-engine/blob/master/search-engine/lib/deck_exporter/cockatrice.rb).
 */
const COCKATRICE_RULES: LayoutNameRules = {
  split: { form: "fullName", verified: true },
  adventure: { form: "fullName", verified: true },
  flip: { form: "frontFace", verified: true },
  transform: { form: "frontFace", verified: true },
  modal_dfc: { form: "frontFace", verified: true },
  meld: { form: "frontFace", verified: true },
};

/**
 * XMage `.dck`. Sources in XMage's code, master 546f424, read 2026-12-06:
 *
 * - XMage stores a split card under its full name and looks every other
 *   multi-face card up by its first face (`CardRepository.findCards`, whose
 *   comment names adventure, flip, transform and modal double-faced cards):
 *   https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/repository/CardRepository.java
 * - `DckDeckImporter` keeps a line's set and number only when the card found
 *   there has the line's exact name, so the name must be XMage's own:
 *   https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/importer/DckDeckImporter.java
 *
 * Meld: `findCards` does not name it. For a meld card `frontFace` and
 * `fullName` write the same name, since Scryfall names it by its own face
 * alone; the rule stays unverified, as Magic Online's does.
 */
const XMAGE_RULES: LayoutNameRules = {
  split: { form: "fullName", verified: true },
  adventure: { form: "frontFace", verified: true },
  flip: { form: "frontFace", verified: true },
  transform: { form: "frontFace", verified: true },
  modal_dfc: { form: "frontFace", verified: true },
  meld: { form: "frontFace", verified: false },
};

/**
 * Forge `.dck`. Verified in Forge's source, master ef8103c, read 2026-12-06:
 *
 * - A card's name is its two halves joined by " // " for a split card, and
 *   its first face's name for every other layout: `CardRules.getName` reads
 *   `CardSplitType`'s aggregation, `COMBINE` for `Split` alone, the primary
 *   or active face for `Flip`, `Adventure`, `Transform`, `Modal` and `Meld`:
 *   https://github.com/Card-Forge/forge/blob/master/forge-core/src/main/java/forge/card/CardRules.java
 *   and
 *   https://github.com/Card-Forge/forge/blob/master/forge-core/src/main/java/forge/card/CardSplitType.java
 * - The card database files each card under that name and under each face's
 *   name (`CardDb.addCard`), so a `.dck` line finds it by either, and finds a
 *   double-faced card's full Scryfall name under neither:
 *   https://github.com/Card-Forge/forge/blob/master/forge-core/src/main/java/forge/card/CardDb.java
 * - Forge's card scripts agree: `fire_ice.txt` is `Name:Fire` with an
 *   `ALTERNATE` `Name:Ice` (`AlternateMode:Split`), and
 *   `bruna_the_fading_light.txt` is `Name:Bruna, the Fading Light`
 *   (`AlternateMode:Meld`), in
 *   https://github.com/Card-Forge/forge/tree/master/forge-gui/res/cardsfolder.
 */
const FORGE_RULES: LayoutNameRules = {
  split: { form: "fullName", verified: true },
  adventure: { form: "frontFace", verified: true },
  flip: { form: "frontFace", verified: true },
  transform: { form: "frontFace", verified: true },
  modal_dfc: { form: "frontFace", verified: true },
  meld: { form: "frontFace", verified: true },
};

/**
 * MTG Arena text. Unverified: Arena's importer is closed source. An Arena
 * export kept in XMage's test data writes `1 Expansion // Explosion (GRN)
 * 224` with Arena's own `DAR` code for Dominaria, so Arena writes a split card
 * under its full name
 * (https://github.com/magefree/mage/blob/master/Mage.Tests/src/test/data/importer/testdeck.mtga,
 * read 2026-12-04). No source shows how Arena spells the other layouts: the
 * Draftsim import guide (https://draftsim.com/mtg-arena-import-deck, updated
 * 2025-12-31, read 2026-12-04) does not cover them, and MTG Arena Zone's
 * guide (https://mtgazone.com/import/) answered HTTP 429 on 2026-12-04.
 */
const ARENA_RULES = sameRuleForEveryLayout(UNVERIFIED_FULL_NAME);

/**
 * Table text, for TableCommander's paste box. Unverified: TableCommander's
 * import page does not say how a multi-face card's name is written
 * (https://tablecommander.com/docs/decks/importing, read 2026-12-09; I-50
 * source 17). It says the import reads Moxfield's text exports, and this
 * app's Moxfield export writes the full name, so the table text keeps it too
 * until a person imports the `tabletext/layouts-v1` fixture.
 */
const TABLE_TEXT_RULES = sameRuleForEveryLayout(UNVERIFIED_FULL_NAME);

/**
 * Tabletop Simulator. The name is a label the game shows over the card and
 * looks nothing up by ("Name supplied in game",
 * https://kb.tabletopsimulator.com/custom-content/save-file-format/, read
 * 2026-12-20), so the full name is right for every layout: a player who
 * searches the pile finds the card by either face.
 */
const TABLETOP_SIMULATOR_RULES = sameRuleForEveryLayout({
  form: "fullName",
  verified: true,
});

/**
 * The app's own plain text. Verified by the app's own import:
 * `src/components/deck/deck-import.roundtrip.test.ts` exports a card of each
 * layout of {@link MULTI_NAME_LAYOUTS}, imports the file back through the
 * import dialog's steps against Scryfall answers recorded on 2026-12-04, and
 * gets the same cards.
 */
const PLAIN_TEXT_RULES = sameRuleForEveryLayout({
  form: "fullName",
  verified: true,
});

/**
 * Every target's name rules. A new target must state a rule for each layout
 * of {@link MULTI_NAME_LAYOUTS}; the type refuses a missing one.
 *
 * Moxfield, TappedOut, Archidekt, MTGGoldfish and EDHREC are closed source,
 * and no import documentation that covers multi-face names was found
 * (searched 2026-12-04; Moxfield's help pages refuse automated requests,
 * https://moxfield.com/help/faq answered HTTP 403, I-50 source 23). They keep
 * the full name, unverified, until a person imports
 * their `layouts-v1` fixture.
 */
export const NAME_RULES: Readonly<Record<ExportTarget, LayoutNameRules>> = {
  moxfield: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  arena: ARENA_RULES,
  mtgo: MTGO_RULES,
  cockatrice: COCKATRICE_RULES,
  xmage: XMAGE_RULES,
  forge: FORGE_RULES,
  tts: TABLETOP_SIMULATOR_RULES,
  tabletext: TABLE_TEXT_RULES,
  tappedout: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  archidekt: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  goldfish: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  edhrec: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  plaintext: PLAIN_TEXT_RULES,
};

const MULTI_NAME_LAYOUT_SET: ReadonlySet<string> = new Set(MULTI_NAME_LAYOUTS);

function isMultiNameLayout(layout: string | null): layout is MultiNameLayout {
  return layout !== null && MULTI_NAME_LAYOUT_SET.has(layout);
}

/** What the name rule reads of a card: its stored name and its printing. */
export type NamedCard = Pick<DeckCard, "name" | "scryfallId">;

/**
 * The printing's layout in `context`; null when the card has no Scryfall id,
 * or the context has no facts or no layout for its printing.
 */
function layoutOf(card: NamedCard, context: ExportContext): string | null {
  if (card.scryfallId === undefined) return null;
  return context.platforms.get(card.scryfallId)?.layout ?? null;
}

/**
 * The name `target` reads for `card`. Pure. The layout comes from the export
 * context only, never from the deck card: the deck does not store it, so a
 * deck exports the same names however its cards reached the store (I-50
 * requirements 1.5 and 2.1).
 *
 * @param target - the export target the name is written for
 * @param card - the card: Scryfall's full name as stored, and its printing
 * @param context - the platform facts of the deck's printings
 * @returns the name in the target's spelling; the stored name when the
 *   context has no layout for the printing, or its layout is normal or not
 *   one of {@link MULTI_NAME_LAYOUTS}
 */
export function exportName(
  target: ExportTarget,
  card: NamedCard,
  context: ExportContext
): string {
  const layout = layoutOf(card, context);
  if (!isMultiNameLayout(layout)) return card.name;
  return SPELLINGS[NAME_RULES[target][layout].form](card.name);
}

/**
 * The stored names whose spelling the export could not check: each card,
 * command zone first, then in deck order, whose name joins several faces and
 * whose printing the context has no layout for, each name once. Such a card is
 * written under its full name, which a target that spells it otherwise may
 * not read. A one-name card is never listed: every rule writes it as stored.
 *
 * @param deck - the deck exported
 * @param context - the platform facts the export read
 * @returns the names, empty when every multi-face name was checked
 */
export function uncheckedNames(
  deck: Pick<Deck, "commander" | "partner" | "companion" | "cards">,
  context: ExportContext
): readonly string[] {
  const unchecked = new Set<string>();
  for (const card of [
    deck.commander,
    deck.partner,
    deck.companion,
    ...deck.cards,
  ]) {
    if (!card?.name.includes(FACE_SEPARATOR)) continue;
    if (layoutOf(card, context) === null) unchecked.add(card.name);
  }
  return [...unchecked];
}
