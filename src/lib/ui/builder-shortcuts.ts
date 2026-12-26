/**
 * The registry of the deck builder's shortcuts: each one's name in the code and
 * its keys (I-37 requirement 12.1).
 *
 * Shared UI, pure. The shortcut list (`KeyboardShortcutsModal`) prints it, and
 * quick add (`useBuilderCommands`) lists the commands it declares. A new
 * shortcut does not compile until quick add says what it does there.
 *
 * Not responsible for: listening to the keys (`useKeyboardShortcuts`,
 * `card-picking`, `QuickAddPaletteHost`); the playtest's own keys
 * (`playtest/hotkeys`).
 *
 * @module ui/builder-shortcuts
 */

/** Names a shortcut; each is a message under `common.shortcuts`. */
export type BuilderShortcutId =
  | "focusSearch"
  | "navigateResults"
  | "addResult"
  | "closeModal"
  | "showShortcuts"
  | "undo"
  | "save"
  | "export"
  | "import"
  | "quickAdd"
  | "selectAllCards"
  | "toggleCardPanel";

/** One shortcut of the builder. */
export interface BuilderShortcut {
  readonly id: BuilderShortcutId;
  /**
   * The keys as they are printed: the same in every language, `⌘Z` and `Esc`
   * included. A chord gives its macOS form, then the other systems'.
   */
  readonly keys: readonly string[];
}

/** Every shortcut of the builder, in the order the list prints them. */
export const BUILDER_SHORTCUTS: readonly BuilderShortcut[] = [
  { id: "focusSearch", keys: ["/"] },
  { id: "navigateResults", keys: ["↑", "↓"] },
  { id: "addResult", keys: ["Enter"] },
  { id: "closeModal", keys: ["Esc"] },
  { id: "showShortcuts", keys: ["?"] },
  { id: "undo", keys: ["⌘Z", "Ctrl+Z"] },
  { id: "save", keys: ["⌘S", "Ctrl+S"] },
  { id: "export", keys: ["⌘E", "Ctrl+E"] },
  { id: "import", keys: ["⌘I", "Ctrl+I"] },
  { id: "quickAdd", keys: ["⌘K", "Ctrl+K"] },
  { id: "selectAllCards", keys: ["⌘A", "Ctrl+A"] },
  { id: "toggleCardPanel", keys: ["P"] },
];

/**
 * The one key to show beside a command, for the player's system.
 *
 * @param shortcut - a shortcut of the registry
 * @param player.isMac - whether the player is on macOS, which uses the ⌘ chords
 * @param player.singleKeysEnabled - the player's single-key switch
 * @returns the key's label, or null for a single key the player turned off
 */
export function shownKey(
  shortcut: BuilderShortcut,
  player: { readonly isMac: boolean; readonly singleKeysEnabled: boolean }
): string | null {
  const [first = null, other] = shortcut.keys;
  const isChord = first?.startsWith("⌘") === true;
  if (!isChord) return player.singleKeysEnabled ? first : null;
  return player.isMac ? first : (other ?? first);
}
