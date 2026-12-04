/**
 * The name each export target reads for a card whose Scryfall name joins
 * several faces (I-50 requirement 2.5).
 *
 * Deck interchange. A deck card stores Scryfall's full name, such as
 * `Fire // Ice`, and its `layout`. Each target spells a multi-face card its
 * own way, and a name its client cannot read becomes a missing card on
 * import. This module holds one rule per target and layout, as data: how the
 * name is written, and whether the rule was read in the source code of a
 * program that reads the target's file (`verified`). An unverified rule waits
 * for a person to import the target's `layouts-v1` fixture into its client
 * (the testing strategy's client acceptance check). A card with no layout, a
 * normal layout or a layout outside {@link MULTI_NAME_LAYOUTS} keeps its full
 * name. Not responsible for: printings or set codes (slice 1), Arena codes
 * (slice 3), MTGO's `CatID` and command-zone placement (slice 6).
 *
 * @module deck/exports/name-rules
 */
import type { DeckCard } from "@/lib/deck/types";
import type { ExportTarget } from "./contract";

/**
 * The Scryfall layouts whose card has more than one name (I-50 requirement
 * 2.5), as Scryfall's `layout` field spells them. Scryfall names a meld card
 * by its own face alone (`Bruna, the Fading Light`, read 2026-12-04): its
 * back is half of an oversized face (CR 712.4), so every rule keeps its name;
 * it is listed so each target states that rule. Aftermath and Room cards are
 * `split` on Scryfall (`Commit // Memory`, `Bottomless Pool // Locker Room`,
 * read 2026-12-04).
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
 *   normal ones (CR 715.4), so that face's name identifies the card.
 * - `slashJoined`: the faces joined by a bare slash (`Fire/Ice`). A split
 *   card has two names (CR 709.4a), so neither half alone is the card.
 */
export type NameForm = "fullName" | "frontFace" | "slashJoined";

/** One target's rule for one layout. */
export interface NameRule {
  readonly form: NameForm;
  /**
   * True when the rule was read in the source code of a program that reads
   * the target's file; false until a person imports the target's
   * `layouts-v1` fixture and records it (I-50 requirement 2.5).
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
 *   (adventure), `Kessig Prowler` (transform) and `Riverglide Pathway`
 *   (modal double-faced):
 *   https://github.com/magefree/mage/blob/master/Mage.Tests/src/test/data/importer/testdeck.dek
 * - XMage looks every multi-face card but a split one up by its first face
 *   (`CardRepository.findCards`):
 *   https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/repository/CardRepository.java
 *
 * Flip and meld: no MTGO sample. mtg.wtf's MTGO exporter says MTGO "knows
 * everything else by its front face alone"
 * (https://github.com/taw/magic-search-engine/blob/master/search-engine/lib/deck_exporter/mtgo.rb),
 * which is a deckbuilder's account, not a client's source.
 */
const MTGO_RULES: LayoutNameRules = {
  split: { form: "slashJoined", verified: true },
  adventure: { form: "frontFace", verified: true },
  flip: { form: "frontFace", verified: false },
  transform: { form: "frontFace", verified: true },
  modal_dfc: { form: "frontFace", verified: true },
  meld: { form: "frontFace", verified: false },
};

/**
 * MTG Arena text. Unverified: Arena's importer is closed source. An Arena
 * export kept in XMage's test data writes `1 Expansion // Explosion (GRN)
 * 224` with Arena's own `DAR` code for Dominaria, so Arena writes a split card
 * under its full name
 * (https://github.com/magefree/mage/blob/master/Mage.Tests/src/test/data/importer/testdeck.mtga,
 * read 2026-12-04). No source shows how Arena spells the other layouts: the
 * Draftsim import guide (updated 2025-12-31, read 2026-12-04) does not cover
 * them, and MTG Arena Zone's guide answered HTTP 429.
 */
const ARENA_RULES = sameRuleForEveryLayout(UNVERIFIED_FULL_NAME);

/**
 * The app's own plain text. Verified: the app reads it back, and its name
 * index resolves both Scryfall's full name and the front face alone
 * (`buildScryfallNameIndex` and `scryfallCollectionLookupName` in
 * `src/lib/scryfall/name-index.ts`, read 2026-12-04).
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
 * (searched 2026-12-04; Moxfield's help pages refuse automated requests, I-50
 * source 23). They keep the full name, unverified, until a person imports
 * their `layouts-v1` fixture.
 */
export const NAME_RULES: Readonly<Record<ExportTarget, LayoutNameRules>> = {
  moxfield: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  arena: ARENA_RULES,
  mtgo: MTGO_RULES,
  tappedout: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  archidekt: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  goldfish: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  edhrec: sameRuleForEveryLayout(UNVERIFIED_FULL_NAME),
  plaintext: PLAIN_TEXT_RULES,
};

const MULTI_NAME_LAYOUT_SET: ReadonlySet<string> = new Set(MULTI_NAME_LAYOUTS);

function isMultiNameLayout(
  layout: string | undefined
): layout is MultiNameLayout {
  return layout !== undefined && MULTI_NAME_LAYOUT_SET.has(layout);
}

/**
 * The name `target` reads for `card`. Pure.
 *
 * @param target - the export target the name is written for
 * @param card - the card: Scryfall's full name as stored, and its layout
 * @returns the name in the target's spelling; the stored name when the
 *   layout is absent, normal or not one of {@link MULTI_NAME_LAYOUTS}
 */
export function exportName(
  target: ExportTarget,
  card: Pick<DeckCard, "name" | "layout">
): string {
  const { layout } = card;
  if (!isMultiNameLayout(layout)) return card.name;
  return SPELLINGS[NAME_RULES[target][layout].form](card.name);
}
