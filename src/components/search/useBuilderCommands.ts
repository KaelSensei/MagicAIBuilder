"use client";
/**
 * The builder's commands as quick add lists them: one per shortcut of the
 * registry, with its name, its key, what it runs and why it cannot act now.
 *
 * Card catalog, quick add (I-37 slice 22). Each command does what its shortcut
 * does, through the same store action or page handler. Two shortcuts are left
 * out: the one that opens quick add, and the arrows, which move in the search
 * results and act on nothing.
 *
 * Not responsible for: finding commands by name (`search/find-commands`), or
 * listening to the keys.
 *
 * @module search/useBuilderCommands
 */
import { useTranslations } from "next-intl";
import { addSelectedResult } from "@/hooks/useKeyboardShortcuts";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { QuickAddCommand } from "@/lib/search/quick-add-options";
import {
  BUILDER_SHORTCUTS,
  shownKey,
  type BuilderShortcut,
  type BuilderShortcutId,
} from "@/lib/ui/builder-shortcuts";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";
import { useIsDesktopScreen } from "@/lib/ui/narrow-screen";
import { useShortcutPreferencesStore } from "@/lib/ui/shortcut-preferences";
import { useUIStore } from "@/lib/ui/store";

/** What the builder page alone knows, for the commands that need it. */
export interface BuilderCommandContext {
  /** The text of the card search; empty when there is nothing to clear. */
  readonly searchText: string;
  /** The card search's results, which Enter adds from. */
  readonly searchResults: readonly ScryfallCard[];
  /** What Enter does with a search result. */
  readonly onAddResult: (card: ScryfallCard) => void;
  /** Shows the search panel, a tab of its own on a phone, and focuses its field. */
  readonly onOpenSearch: () => void;
  /** Shows the deck panel, a tab of its own on a phone. */
  readonly onShowDeck: () => void;
}

type CommandId = Exclude<BuilderShortcutId, "navigateResults" | "quickAdd">;

type UnavailableReason =
  | "nothingToUndo"
  | "noResult"
  | "searchEmpty"
  | "keptInBrowser"
  | "noCardShown"
  | "narrowScreen";

interface CommandAction {
  readonly run: () => void;
  /** Why the command cannot act now, or null when it can. */
  readonly blockedBy: UnavailableReason | null;
}

function isCommand(
  shortcut: BuilderShortcut
): shortcut is BuilderShortcut & { readonly id: CommandId } {
  return shortcut.id !== "navigateResults" && shortcut.id !== "quickAdd";
}

const COMMAND_SHORTCUTS = BUILDER_SHORTCUTS.filter(isCommand);

/** What each command runs, and what holds it back now. */
function useCommandActions(
  page: BuilderCommandContext
): Readonly<Record<CommandId, CommandAction>> {
  const canUndo = useDeckStore((s) => s.undoStack.length > 0);
  const isGuestDeck = useDeckStore((s) => isGuestDeckId(s.activeDeckId ?? ""));
  const selectAllCards = useUIStore((s) => s.selectAllCards);
  const hasRoomForPanel = useIsDesktopScreen();
  const ui = useUIStore.getState();
  const deck = useDeckStore.getState();
  return {
    focusSearch: {
      run: () => {
        page.onOpenSearch();
        ui.focusSearch();
      },
      blockedBy: null,
    },
    addResult: {
      run: () => addSelectedResult(page.searchResults, page.onAddResult),
      blockedBy: page.searchResults.length > 0 ? null : "noResult",
    },
    closeModal: {
      run: ui.clearSearch,
      blockedBy: page.searchText === "" ? "searchEmpty" : null,
    },
    showShortcuts: {
      run: () => ui.setShowKeyboardModal(true),
      blockedBy: null,
    },
    undo: {
      run: () => void deck.undo(),
      blockedBy: canUndo ? null : "nothingToUndo",
    },
    save: {
      run: () => void deck.forceSave(),
      // A guest's deck is written to the browser at each change; the server has none to read.
      blockedBy: isGuestDeck ? "keptInBrowser" : null,
    },
    export: { run: () => ui.setShowExportModal(true), blockedBy: null },
    import: { run: () => ui.setShowImportModal(true), blockedBy: null },
    selectAllCards: {
      run: () => {
        page.onShowDeck();
        selectAllCards?.();
      },
      blockedBy: selectAllCards === null ? "noCardShown" : null,
    },
    toggleCardPanel: {
      run: useBuilderPanelsPreferencesStore.getState().toggleCardPanel,
      blockedBy: hasRoomForPanel ? null : "narrowScreen",
    },
  };
}

/** Stands in for a page that declares no command. */
const NO_PAGE: BuilderCommandContext = {
  searchText: "",
  searchResults: [],
  onAddResult: () => undefined,
  onOpenSearch: () => undefined,
  onShowDeck: () => undefined,
};

/**
 * The commands quick add offers on this page.
 *
 * @param page - the builder page's part; left out where no builder is open
 * @returns every command of the registry in its order, or none without a builder
 */
export function useBuilderCommands(
  page: BuilderCommandContext | undefined
): readonly QuickAddCommand[] {
  const t = useTranslations("search.quickAdd");
  const singleKeysEnabled = useShortcutPreferencesStore(
    (s) => s.singleKeyShortcutsEnabled
  );
  const actions = useCommandActions(page ?? NO_PAGE);
  if (!page) return [];
  const isMac = navigator.userAgent.toUpperCase().includes("MAC");
  return COMMAND_SHORTCUTS.map((shortcut) => {
    const { run, blockedBy } = actions[shortcut.id];
    return {
      id: shortcut.id,
      name: t(`commandNames.${shortcut.id}`),
      words: t(`commandWords.${shortcut.id}`),
      shortcut: shownKey(shortcut, { isMac, singleKeysEnabled }),
      unavailable: blockedBy && t(`commandUnavailable.${blockedBy}`),
      run,
    };
  });
}
