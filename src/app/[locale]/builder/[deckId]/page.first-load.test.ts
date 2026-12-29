/**
 * The builder's first load leaves out what the builder shows only after a
 * click or below its first screen (I-71 slice 7,
 * docs/product/specs/i71-speed-uptime-and-recovery.md 2.1 and 2.2).
 * `perf-budgets.json` caps the route's first-load JavaScript; each part in
 * {@link ON_DEMAND} is loaded through its slot's `onDemandPart`, a dynamic
 * `import()`, in a chunk of its own that arrives after the page's own.
 *
 * This guard walks the static imports from the builder page, the ones the
 * bundler puts in the first load (`test/first-load-graph`), and holds that
 * each part is reached only through a dynamic `import()`. One static import of
 * a part, anywhere on the way, would put it back in the first load and fail no
 * other unit test; the build's own measure is
 * `scripts/check-bundle-budget.mjs`, in CI.
 *
 * It walks from the page only, not from `src/app/[locale]/layout.tsx` and its
 * providers, which are in the route's first load too: nothing there imports
 * these parts today, and the layouts' bytes are left to
 * `check-bundle-budget.mjs`.
 */
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dynamicTargetsOf,
  staticGraphOf,
  type OnDemandPartFiles,
} from "@/test/first-load-graph";

const PAGE = "src/app/[locale]/builder/[deckId]/page.tsx";

const ON_DEMAND: readonly OnDemandPartFiles[] = [
  {
    file: "src/components/search/SearchFilters.tsx",
    loadedBy: "src/components/builder/SearchFiltersSlot.tsx",
    shown: "after a press on Show filters, under the search field",
  },
  {
    file: "src/components/help/CardSearchHelpRow.tsx",
    loadedBy: "src/components/builder/CardSearchHelpSlot.tsx",
    shown: "above the results, when the search names a word the help explains",
  },
  {
    file: "src/components/deck/DeckSigns.tsx",
    loadedBy: "src/components/deck/DeckSignsSlot.tsx",
    shown: "after a press on What the marks and icons mean, under the cards",
  },
  {
    file: "src/components/builder/builds/BuildsDialog.tsx",
    loadedBy: "src/components/builder/builds/BuildSwitcher.tsx",
    shown: "after a press on the button that names the build on screen",
  },
  {
    file: "src/components/builder/builds/BuildScreen.tsx",
    loadedBy: "src/components/builder/builds/BuildScreenSlot.tsx",
    shown: "once the player opens a build of the deck",
  },
  {
    file: "src/lib/onboarding/open-sample-deck.ts",
    loadedBy: "src/hooks/useOpenSampleDeck.ts",
    shown: "after a press on a sample deck",
  },
  {
    file: "src/components/deck/ChooseUsernameLink.tsx",
    loadedBy: "src/components/deck/DeckVisibilityToggle.tsx",
    shown: "under the switch of a public deck whose owner has no username",
  },
  {
    file: "src/components/onboarding/GuestDecksAside.tsx",
    loadedBy: "src/components/onboarding/GuestDecksAsideSlot.tsx",
    shown: "at the top of the guest builder, once a deck was set aside",
  },
  {
    file: "src/components/deck/BracketAuditDialog.tsx",
    loadedBy: "src/components/deck/BracketAuditDialogSlot.tsx",
    shown: "after a press on the bracket badge's audit button",
  },
  {
    file: "src/components/deck/ExportModal.tsx",
    loadedBy: "src/components/deck/ExportModalSlot.tsx",
    shown:
      "after the player asks for an export (the Export button, or Ctrl/Cmd+E)",
  },
  {
    file: "src/components/deck/ImportDialog.tsx",
    loadedBy: "src/components/deck/ImportDialogSlot.tsx",
    shown: "after the player asks for an import (the header, or Ctrl/Cmd+I)",
  },
  {
    file: "src/components/playtest/PlaytestModal.tsx",
    loadedBy: "src/components/playtest/PlaytestModalSlot.tsx",
    shown: "after a press on Playtest this deck",
  },
  {
    file: "src/components/playtest/SavedVersionPlaytest.tsx",
    loadedBy: "src/components/playtest/SavedVersionPlaytestSlot.tsx",
    shown: "after a press on Playtest this snapshot, in the History panel",
  },
  {
    // It brings the panel itself, ManaBaseCheckPanel, and works its figures out.
    file: "src/components/deck/DeckManaBaseCheck.tsx",
    loadedBy: "src/components/deck/ManaBaseCheckPanelSlot.tsx",
    shown: "in the Stats panel, below its first screen",
  },
  {
    file: "src/components/deck/SnapshotList.tsx",
    loadedBy: "src/components/deck/SnapshotsPanel.tsx",
    shown: "after a press on Snapshot list, in the History panel",
  },
  {
    file: "src/components/builder/builds/RestorePreview.tsx",
    loadedBy: "src/components/deck/SnapshotsPanel.tsx",
    shown:
      "once the player confirms the restore of a snapshot, in the History panel",
  },
  {
    file: "src/components/deck/PlaytestChanges.tsx",
    loadedBy: "src/components/deck/PlaytestChangesSlot.tsx",
    shown:
      "after a press on Changes since the last playtest, in the History panel",
  },
  {
    file: "src/components/deck/DeckProblems.tsx",
    loadedBy: "src/components/deck/DeckProblemsSlot.tsx",
    shown: "above the card list, once the page is there",
  },
  {
    file: "src/components/deck/RuleExplanation.tsx",
    loadedBy: "src/components/deck/WarningWhy.tsx",
    shown: "after a press on the Why? of a deck warning",
  },
  {
    file: "src/components/help/HelpTipPanel.tsx",
    loadedBy: "src/components/help/HelpTip.tsx",
    shown: "after a press on an info button, beside a figure or on a card row",
  },
  {
    file: "src/components/onboarding/FirstBuildChecklist.tsx",
    loadedBy: "src/components/onboarding/FirstBuildChecklistSlot.tsx",
    shown: "under the cards of a guest's deck, or of a player's only deck",
  },
  {
    file: "src/components/deck/DeckFilterBar.tsx",
    loadedBy: "src/components/deck/MainZoneToolbar.tsx",
    shown: "after a press on Find a card, in the deck's toolbar",
  },
  {
    file: "src/components/deck/DeckDisplaySheet.tsx",
    loadedBy: "src/components/deck/DeckDisplaySheetSlot.tsx",
    shown: "after a press on Layout, in the phone's toolbar",
  },
  {
    file: "src/components/builder/BuilderMoreSheet.tsx",
    loadedBy: "src/components/builder/BuilderMoreSheetSlot.tsx",
    shown: "after a press on More, in the phone's toolbar",
  },
  {
    file: "src/components/deck/MainSelectionBar.tsx",
    loadedBy: "src/components/deck/MainSelectionBarSlot.tsx",
    shown: "once the player selects several cards of the main deck",
  },
  {
    file: "src/components/deck/SecondaryZoneContent.tsx",
    loadedBy: "src/components/deck/SecondaryZoneContentSlot.tsx",
    shown: "after a press on the Sideboard or Considering tab",
  },
  {
    file: "src/components/deck/StacksView.tsx",
    loadedBy: "src/components/deck/StacksViewSlot.tsx",
    shown: "once the player chooses Stacks view, in the deck's toolbar",
  },
  {
    file: "src/components/deck/DeckTableView.tsx",
    loadedBy: "src/components/deck/DeckTableViewSlot.tsx",
    shown: "once the player chooses Table view, in the deck's toolbar",
  },
  {
    file: "src/components/deck/TextView.tsx",
    loadedBy: "src/components/deck/TextViewSlot.tsx",
    shown: "once the player chooses Text view, in the deck's toolbar",
  },
  {
    file: "src/components/deck/SubstituteDialog.tsx",
    loadedBy: "src/components/deck/SubstituteDialogSlot.tsx",
    shown: "after a deck row asks for an owned card in its place",
  },
  {
    file: "src/components/deck/AddToOtherDeckDialog.tsx",
    loadedBy: "src/components/deck/AddToOtherDeckDialogSlot.tsx",
    shown: "after a press on Add to another deck, in a row's More actions menu",
  },
  {
    file: "src/components/deck/BulkEditModal.tsx",
    loadedBy: "src/components/deck/BulkEditModalSlot.tsx",
    shown: "after a press on Bulk Edit, in the title bar",
  },
  {
    file: "src/lib/deck/bulk-edit-request.ts",
    loadedBy: "src/lib/deck/store.ts",
    shown: "after a save in the Bulk Edit dialog, and an undo of it",
  },
  {
    file: "src/components/layout/KeyboardShortcutsModal.tsx",
    loadedBy: "src/components/layout/KeyboardShortcutsModalSlot.tsx",
    shown: "after a press on the shortcuts button of the title bar, or on ?",
  },
  {
    file: "src/components/deck/CardPackagesContent.tsx",
    loadedBy: "src/components/deck/CardPackagesPanel.tsx",
    shown: "after a press on Card packages, in the Stats panel",
  },
  {
    // Its own on-demand part, ThemeAlternatives, is out of the first load with it.
    file: "src/components/deck/OpenedTheme.tsx",
    loadedBy: "src/components/deck/ThemePanel.tsx",
    shown: "after a press on Theme, in the Deck details panel",
  },
  {
    file: "src/components/deck/OpeningSimulationPanel.tsx",
    loadedBy: "src/components/deck/OpeningSimulationSlot.tsx",
    shown: "after a press on Simulated Opening Hands, in the Stats panel",
  },
  {
    // It brings the panel itself, AISuggestionsPanel, out of the first load with it.
    file: "src/components/deck/PricedSuggestionsPanel.tsx",
    loadedBy: "src/components/deck/AISuggestionsPanelSlot.tsx",
    shown: "in the Stats panel, under the deck's details and its bracket",
  },
  {
    file: "src/components/deck/DrawOddsPanel.tsx",
    loadedBy: "src/components/deck/DrawOddsPanelSlot.tsx",
    shown: "near the end of the Stats panel, far below its first screen",
  },
  {
    file: "src/components/deck/ShoppingListModal.tsx",
    loadedBy: "src/components/deck/ShoppingListModalSlot.tsx",
    shown: "after a press on Shopping list, in the collection panel",
  },
  {
    file: "src/components/deck/PrintingRuleDialog.tsx",
    loadedBy: "src/components/deck/PrintingRuleDialogSlot.tsx",
    shown: "after a press on Apply my printing rule, in the Deck Price panel",
  },
  {
    file: "src/lib/deck/change-set-undo.ts",
    loadedBy: "src/lib/deck/store.ts",
    shown: "after an undo of a reviewed change set",
  },
  {
    file: "src/components/deck/DeckPrimerEditorDialog.tsx",
    loadedBy: "src/components/deck/DeckPrimerEditorDialogSlot.tsx",
    shown: "after a press on the deck's description, in Deck details",
  },
  {
    file: "src/components/card/PrintingSelectorModal.tsx",
    loadedBy: "src/components/card/PrintingSelectorModalSlot.tsx",
    shown: "after a press on a search result or on a card of the deck",
  },
  {
    file: "src/components/search/QuickAddPalette.tsx",
    loadedBy: "src/components/search/QuickAddPaletteSlot.tsx",
    shown:
      "after a press on Quick add, in the title bar or the phone's toolbar, or on Ctrl/Cmd+K",
  },
  {
    file: "src/components/ui/layout-motion-features.ts",
    loadedBy: "src/app/[locale]/builder/[deckId]/page.tsx",
    shown: "when a row of the deck list moves",
  },
  {
    // It brings the panel's sections, the hook that reads its two sources and their answers' checks.
    file: "src/modules/meta-insights/ui/MetaPanelContent.tsx",
    loadedBy: "src/modules/meta-insights/ui/MetaPanel.tsx",
    shown: "after a press on Meta Analysis, in the Stats panel",
  },
  {
    file: "src/modules/combos/client/combo-lookup-response.ts",
    loadedBy: "src/modules/combos/client/api.ts",
    shown: "with the answer of the deck's combo lookup, which it reads",
  },
  {
    file: "src/lib/ai/usage/denial-response.ts",
    loadedBy: "src/lib/ai/usage/refusal.ts",
    shown: "once an AI suggestion call has failed",
  },
  {
    file: "src/lib/ai/suggest-payload.ts",
    loadedBy: "src/hooks/useAISuggestions.ts",
    shown:
      "after a press on Analyze, in the suggestions panel: it writes the request",
  },
  {
    file: "src/lib/ai/suggestion-stream.ts",
    loadedBy: "src/hooks/useAISuggestions.ts",
    shown:
      "after a press on Analyze, in the suggestions panel: it reads the answer",
  },
];

/**
 * What only an on-demand part computes with. The page can pass the part what it reads (the deck, the
 * average mana value) and leave the working out to it, so this code arrives with the part.
 */
const READ_BY_PARTS_ONLY: readonly string[] = [
  "src/lib/deck/mana-base-check.ts",
  "src/lib/deck/classified-rows.ts",
  "src/lib/deck-lab/classify-card.ts",
  "src/lib/ai/archetypes.ts",
  "src/lib/ai/english-deck-warning.ts",
  "src/modules/meta-insights/client/useMetaPanel.ts",
  "src/modules/meta-insights/client/useMetaAnalysis.ts",
  "src/modules/meta-insights/ui/EdhrecCardsSection.tsx",
  "src/modules/meta-insights/ui/MetaShiftsSection.tsx",
  "src/modules/meta-insights/ui/TournamentDecksSection.tsx",
];

/** A static import of Zod that the build keeps, so not an `import type`. */
const ZOD_IMPORT = /^\s*import\s+(?!type\s)[^'"]*?\sfrom\s+["']zod["']/m;

describe("the builder page's first load", () => {
  const firstLoad = staticGraphOf(PAGE);
  const parts = ON_DEMAND.map((part) => part.file);

  it("reaches no part it shows on demand through a static import", () => {
    expect(parts.filter((part) => firstLoad.has(part))).toEqual([]);
  });

  it("loads each of those parts through a dynamic import", () => {
    const loadedOnDemand = dynamicTargetsOf(firstLoad);
    expect(parts.filter((part) => !loadedOnDemand.has(part))).toEqual([]);
  });

  it("leaves to those parts the rules that only they read", () => {
    // A renamed file would leave the list without a word: each one has to be there.
    expect(READ_BY_PARTS_ONLY.filter((file) => !existsSync(file))).toEqual([]);
    expect(READ_BY_PARTS_ONLY.filter((file) => firstLoad.has(file))).toEqual(
      []
    );
  });

  // Each info button shows one definition; the glossary and the methods hold them all (I-64 slice 4).
  it("holds neither the glossary nor the methods", () => {
    const texts = [...firstLoad.keys()].filter((file) =>
      /^src\/content\/(?:glossary|methods|help-tips)\//.test(file)
    );
    expect(texts).toEqual([]);
  });

  // The report link is in every header: it writes the form's address and never reads one (I-64
  // slice 9). The help search and its index arrive with the row of the card search.
  it("holds neither the help search nor the list of its articles", () => {
    const help = [...firstLoad.keys()].filter(
      (file) =>
        /^src\/content\/help\//.test(file) ||
        /^src\/lib\/help\/(?:help-index|help-paths|search|suggest-articles|term-named)/.test(
          file
        )
    );
    expect(help).toEqual([]);
  });

  // Zod came with six modules and weighed more than any part above. A schema belongs to a route, or
  // to a module that reads an answer and arrives with it.
  it("holds no module that imports Zod", () => {
    const importers = [...firstLoad].flatMap(([file, source]) =>
      ZOD_IMPORT.test(source) ? [file] : []
    );
    expect(importers).toEqual([]);
  });

  it("holds each module that loads one of those parts", () => {
    const loaders = ON_DEMAND.map((part) => part.loadedBy);
    expect(loaders.filter((loader) => !firstLoad.has(loader))).toEqual([]);
  });
});
