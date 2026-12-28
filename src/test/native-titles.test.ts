// @vitest-environment node
/**
 * The ratchet of I-64 requirement 4.5: no new native `title`.
 *
 * {@link RECORDED} holds the titles each shipped component still has. One more
 * fails, and so does one fewer until its line is lowered, so the record only
 * goes down, as the lint ratchet does (docs/engineering/quality-gate.md).
 */
import { describe, expect, it } from "vitest";
import { nativeTitleCount } from "./native-titles";
import { readShippedSources } from "./shipped-sources";

/** The native titles left, by file. Lower a count when one goes; never raise it. */
const RECORDED: Readonly<Record<string, number>> = {
  "src/app/[locale]/builder/[deckId]/page.tsx": 6,
  "src/components/builder/BuilderColorSearchPicker.tsx": 1,
  "src/components/builder/BuilderNameSearchModeBar.tsx": 3,
  "src/components/builder/DeleteDeckButton.tsx": 1,
  "src/components/card/CardFlip.tsx": 2,
  "src/components/card/CardListItem.tsx": 6,
  "src/components/card/CardNoteInline.tsx": 1,
  "src/components/card/CardRowActions.tsx": 2,
  "src/components/card/CardRowMoreMenu.tsx": 1,
  "src/components/card/CardSearchListItem.tsx": 1,
  "src/components/collection/CollectionBadge.tsx": 1,
  "src/components/collection/CollectionGridCard.tsx": 1,
  "src/components/collection/CollectionListRow.tsx": 1,
  "src/components/collection/CollectionSetFilter.tsx": 1,
  "src/components/collection/DeckCardOwnershipBadge.tsx": 2,
  "src/components/collection/QuickAddCollectionButton.tsx": 2,
  "src/components/community/VoteButtons.tsx": 1,
  "src/components/deck/BracketIndicator.tsx": 2,
  "src/components/deck/BracketWarnings.tsx": 1,
  "src/components/deck/BulkEditButton.tsx": 1,
  "src/components/deck/CardPanelToggle.tsx": 1,
  "src/components/deck/CardWarning.tsx": 1,
  "src/components/deck/CollectionBadgesToggle.tsx": 1,
  "src/components/deck/ColorDistribution.tsx": 1,
  "src/components/deck/ColorIdentityBanner.tsx": 1,
  "src/components/deck/CommandZoneRemoveButton.tsx": 1,
  "src/components/deck/ComparisonCopyButton.tsx": 1,
  "src/components/deck/DeckBuildsLine.tsx": 1,
  "src/components/deck/DeckDatesLine.tsx": 1,
  "src/components/deck/DeckDescriptionEditor.tsx": 1,
  "src/components/deck/DeckFilterFields.tsx": 1,
  "src/components/deck/DeckTableNameCell.tsx": 1,
  "src/components/deck/DeckTableRow.tsx": 3,
  "src/components/deck/DeckTargetBracketPicker.tsx": 1,
  "src/components/deck/DeckWizard.tsx": 1,
  "src/components/deck/GridZoneCard.tsx": 2,
  "src/components/deck/ImportDialog.tsx": 1,
  "src/components/deck/LibraryBracketTag.tsx": 1,
  "src/components/deck/MainZoneToolbar.tsx": 1,
  "src/components/deck/ReadOnlyCardGroups.tsx": 1,
  "src/components/deck/SecondaryZoneContent.tsx": 2,
  "src/components/deck/SharePopover.tsx": 1,
  "src/components/deck/SharePopoverPanel.tsx": 1,
  "src/components/deck/SnapshotRow.tsx": 3,
  "src/components/deck/SnapshotsPanel.tsx": 1,
  "src/components/deck/SortGroupToolbar.tsx": 2,
  "src/components/deck/StackCardActions.tsx": 3,
  "src/components/deck/StackParts.tsx": 1,
  "src/components/deck/SuggestionIgnoreButton.tsx": 1,
  "src/components/deck/SuggestionPickButton.tsx": 1,
  "src/components/deck/ThemeDetector.tsx": 1,
  "src/components/deck/TokenLibraryPanel.tsx": 2,
  "src/components/deck/ToolbarToggle.tsx": 1,
  "src/components/layout/KeyboardShortcutsTrigger.tsx": 1,
  "src/components/layout/LocaleSwitcher.tsx": 1,
  "src/components/playtest/PlaytestKeys.tsx": 1,
  "src/components/search/QuickAddPaletteHost.tsx": 1,
  "src/components/search/SearchFilterControls.tsx": 1,
  "src/components/search/SearchFilters.tsx": 3,
};

const HOW_TO_FIX =
  "A native `title` shows on a mouse hover only. For a new one, write visible text or use HelpTip " +
  "(src/components/help/HelpTip.tsx); an icon button takes an aria-label. For one removed, lower its count in RECORDED";

/** The components that have a native title, with how many. */
function nativeTitlesByFile(): Readonly<Record<string, number>> {
  return Object.fromEntries(
    readShippedSources()
      .filter(
        ({ path, source }) => path.endsWith(".tsx") && source.includes("title")
      )
      .map(({ path, source }) => [path, nativeTitleCount(source)] as const)
      .filter(([, count]) => count > 0)
  );
}

describe("nativeTitleCount", () => {
  it("counts the title of an HTML element", () => {
    expect(nativeTitleCount('<p title="Estimated">B3</p>')).toBe(1);
  });

  it("leaves out the title of a component, which draws it as a heading or names a dialog", () => {
    expect(
      nativeTitleCount("<Modal title={name}><p title={name}>B3</p></Modal>")
    ).toBe(1);
  });

  it("leaves out the title of a frame, which is its accessible name", () => {
    expect(nativeTitleCount("<iframe title={name} />")).toBe(0);
  });

  it("counts an animated element, and not a component read from an object", () => {
    expect(nativeTitleCount("<motion.button title={name} />")).toBe(1);
    expect(nativeTitleCount("<parts.Dialog title={name} />")).toBe(0);
  });
});

describe("native titles of the shipped components", () => {
  it("never grow, file by file", () => {
    expect(nativeTitlesByFile(), HOW_TO_FIX).toEqual(RECORDED);
  });
});
