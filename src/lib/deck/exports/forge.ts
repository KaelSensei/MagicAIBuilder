/**
 * The Forge `.dck` deck export (I-50 requirement 3.3).
 *
 * Deck interchange. Forge's own deck file, as `DeckSerializer` writes it and
 * reads it back (Forge master ef8103c, read 2026-12-06:
 * https://github.com/Card-Forge/forge/blob/master/forge-core/src/main/java/forge/deck/io/DeckSerializer.java).
 * A `[metadata]` section holds `Name=`; Forge finds that section by its
 * lower-case name (`readDeckMetadata`), and reads no deck without it (or the
 * legacy `[general]` section it still falls back to, `DeckSerializer.java`
 * L32-38). One
 * section per non-empty zone follows, as `serializeDeck` skips an empty one,
 * in the order Forge's own Commander decks use: `[Commander]`, then `[Main]`
 * (`forge-gui/res/rogue/commanders/nick.dck`). Forge matches those headers by
 * name, ignoring case (`DeckSection.smartValueOf`), and reads each card line
 * as `N Name` (`CardPool.processCardList`, pattern `((\d+)\s+)?(.*?)`).
 * Names only: a line may add `|SET` (`CardDb.CardRequest.fromString`), which
 * waits until a fixture shows Forge takes Scryfall's set codes (I-50 3.3), so
 * Forge picks the printing its art preference names (`CardDb.tryGetCard`).
 *
 * The companion goes in `[Sideboard]`, first, then the deck's sideboard:
 * when a game starts, Forge looks for a companion among the sideboard's cards
 * only (`Match.java` calls `Player.assignCompanion`, which reads
 * `ZoneType.Sideboard`), and Forge's own Moxfield import files companions in
 * the sideboard (`MoxfieldDeckUrlProvider`). All read on master ef8103c,
 * 2026-12-06: https://github.com/Card-Forge/forge/blob/master/forge-game/src/main/java/forge/game/player/Player.java
 * and
 * https://github.com/Card-Forge/forge/blob/master/forge-gui/src/main/java/forge/deck/MoxfieldDeckUrlProvider.java.
 * Not responsible for: each layout's name (`name-rules.ts`) and set codes on
 * card lines (a later slice).
 *
 * @module deck/exports/forge
 */
import { getFormatConfig } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import type { ExportContext, ExportNotice, ExportResult } from "./contract";
import { exportName } from "./name-rules";
import { commandersMovedToMainDeck, droppedZone } from "./notices";
import { sideboardWithCompanion, type ZoneEntry } from "./sideboard";
import { commanderEntries, mainDeckEntries } from "./zone-entries";

/** A deck section of Forge's file, by the name `DeckSection` gives it. */
type ForgeSection = "Commander" | "Main" | "Sideboard";

/**
 * What each section of the `.dck` file holds, and the notices for the cards
 * the file moves or leaves out, in that order.
 */
interface DckSections {
  readonly commander: readonly ZoneEntry[];
  readonly main: readonly ZoneEntry[];
  readonly sideboard: readonly ZoneEntry[];
  readonly notices: readonly ExportNotice[];
}

/**
 * A format with a commander: the commander and the partner or Background
 * (CR 903.3, CR 702.124a) in `[Commander]`, which Forge's Commander variants
 * put in the command zone (`RegisteredPlayer.forCommander`).
 */
function commanderSections(deck: Deck): DckSections {
  return {
    commander: commanderEntries(deck),
    main: mainDeckEntries(deck),
    sideboard: sideboardWithCompanion(deck),
    notices: droppedZone(deck, "maybeboard"),
  };
}

/**
 * A format with no commander: Forge lists no `[Commander]` section for it
 * (`DeckFormat.getSupportedSections`) and plays none, so a commander the deck
 * kept from another format (`setFormat` keeps it) goes first in `[Main]`,
 * with a notice, as the playtest deals it into the library
 * (`lib/playtest/deal.ts`) and XMage's export writes it.
 */
function constructedSections(deck: Deck): DckSections {
  return {
    commander: [],
    main: [...commanderEntries(deck), ...mainDeckEntries(deck)],
    sideboard: sideboardWithCompanion(deck),
    notices: [
      ...commandersMovedToMainDeck(deck),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}

/** The sections of `deck`'s format: with or without a `[Commander]` section. */
function sectionsOf(deck: Deck): DckSections {
  return getFormatConfig(deck.format).hasCommander
    ? commanderSections(deck)
    : constructedSections(deck);
}

/**
 * The `[metadata]` section: the deck's name, and nothing Forge does not need.
 * `Deck Type=` and the other keys are optional (`DeckFileHeader` reads the
 * type as Constructed without one), and Forge's own decks omit them. The name
 * loses its line breaks, as `DeckSerializer.serializeDeck` writes it, so it
 * stays on one line.
 */
function metadataLines(deck: Pick<Deck, "name">): readonly string[] {
  return ["[metadata]", `Name=${deck.name.replaceAll(/[\r\n]/g, "")}`];
}

/** A `[Section]` header and its `N Name` lines; nothing for an empty zone. */
function sectionLines(
  section: ForgeSection,
  entries: readonly ZoneEntry[],
  context: ExportContext
): readonly string[] {
  if (entries.length === 0) return [];
  return [
    `[${section}]`,
    ...entries.map(
      (entry) => `${entry.quantity} ${exportName("forge", entry.card, context)}`
    ),
  ];
}

/** The `.dck` text: `[metadata]`, then each non-empty section. */
function dckText(
  deck: Pick<Deck, "name">,
  sections: DckSections,
  context: ExportContext
): string {
  return [
    ...metadataLines(deck),
    ...sectionLines("Commander", sections.commander, context),
    ...sectionLines("Main", sections.main, context),
    ...sectionLines("Sideboard", sections.sideboard, context),
  ].join("\n");
}

/**
 * The `.dck` text of `deck`, without a final line break.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   layout, and so its name in Forge
 */
export function exportForge(deck: Deck, context: ExportContext): string {
  return dckText(deck, sectionsOf(deck), context);
}

/**
 * The Forge export as an {@link ExportResult}: a `.dck` text file named
 * `<deck>_forge.dck`, so it never takes the name of XMage's `.dck`, which
 * Forge's deck loader cannot read (its Import dialog can). Each Considering card it leaves out gets a `cardDropped`
 * notice (I-50 requirement 1.3: Considering cards enter no playable zone).
 * For a format with no commander, each commander it writes into `[Main]`
 * gets a `cardMoved` notice first.
 */
export function forgeExport(deck: Deck, context: ExportContext): ExportResult {
  const sections = sectionsOf(deck);
  return {
    content: dckText(deck, sections, context),
    fileName: `${underscoreFileStem(deck.name)}_forge.dck`,
    mimeType: "text/plain",
    notices: sections.notices,
  };
}
