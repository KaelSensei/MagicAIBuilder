"use client";
// Keyboard shortcuts help modal — triggered by "?" or by the ⌨ button
import { useTranslations } from "next-intl";
import { Keyboard } from "lucide-react";
import { useUIStore } from "@/lib/ui/store";
import { PLAYTEST_SHOW_KEYS_HOTKEY } from "@/lib/playtest/hotkeys";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import { DIALOG_CLOSE_TARGET, DIALOG_POSITION } from "@/components/ui/dialog-layout";
import { SingleKeyShortcutsSwitch } from "@/components/layout/SingleKeyShortcutsSwitch";

interface ShortcutEntry {
  readonly keys: readonly string[];
  /** Message key under `common.shortcuts`, resolved at render. */
  readonly descriptionKey: string;
}

/**
 * The chords are literal on purpose — `⌘Z` and `Esc` are the same on a French
 * keyboard — while the descriptions are keys, since those are prose.
 */
const SHORTCUTS: ShortcutEntry[] = [
  { keys: ["/"], descriptionKey: "focusSearch" },
  { keys: ["↑", "↓"], descriptionKey: "navigateResults" },
  { keys: ["Enter"], descriptionKey: "addResult" },
  { keys: ["Esc"], descriptionKey: "closeModal" },
  { keys: ["?"], descriptionKey: "showShortcuts" },
  { keys: ["⌘Z", "Ctrl+Z"], descriptionKey: "undo" },
  { keys: ["⌘S", "Ctrl+S"], descriptionKey: "save" },
  { keys: ["⌘E", "Ctrl+E"], descriptionKey: "export" },
  { keys: ["⌘I", "Ctrl+I"], descriptionKey: "import" },
  { keys: ["⌘K", "Ctrl+K"], descriptionKey: "quickAdd" },
  { keys: ["⌘A", "Ctrl+A"], descriptionKey: "selectAllCards" },
];

interface KeybadgeProps {
  readonly label: string;
}

function Keybadge({ label }: KeybadgeProps) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1.5 rounded border border-[var(--line)] bg-[var(--background)] text-xs font-mono text-[var(--text-primary)] shadow-sm">
      {label}
    </kbd>
  );
}

/**
 * The line that closes the list: the playtest has keys of its own, and its cheat sheet opens
 * with the key and the button the playtest itself uses, read from there so the two agree.
 */
function PlaytestKeysPointer() {
  const t = useTranslations("common");
  const tPlaytestKeys = useTranslations("playtest.hotkeys");

  return (
    <p className="pt-3 text-xs text-[var(--text-secondary)]">
      {t("shortcuts.playtestPointer", {
        key: PLAYTEST_SHOW_KEYS_HOTKEY.labels.join(" / "),
        button: tPlaytestKeys("open"),
      })}
    </p>
  );
}

/**
 * The shortcut list, its pointer to the playtest's own keys, and its single-key switch, opened
 * by `?` or the ⌨ trigger.
 */
export function KeyboardShortcutsModal() {
  const t = useTranslations("common");
  const showKeyboardModal = useUIStore((s) => s.showKeyboardModal);
  const setShowKeyboardModal = useUIStore((s) => s.setShowKeyboardModal);

  return (
    <Modal
      open={showKeyboardModal}
      onClose={() => setShowKeyboardModal(false)}
      maxWidth="sm:w-[460px] sm:max-w-[90vw]"
      className={cn(DIALOG_POSITION, "max-sm:mx-0")}
      showClose={false}
    >
      {/* Header with icon */}
      <div className="flex items-center gap-2 px-5 py-4 border-b border-[var(--line)]">
        <Keyboard className="w-4 h-4 text-[var(--accent-text)]" />
        <ModalTitle className="text-sm font-semibold text-[var(--text-primary)] flex-1">
          {t("shortcuts.title")}
        </ModalTitle>
        <button
          type="button"
          onClick={() => setShowKeyboardModal(false)}
          className={cn(
            DIALOG_CLOSE_TARGET,
            "p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          )}
          aria-label={t("actions.close")}
        >
          ✕
        </button>
      </div>

      {/* Shortcuts table */}
      <div className="px-5 py-4 space-y-1">
        {SHORTCUTS.map((entry) => (
          <div
            key={entry.descriptionKey}
            className="flex items-center justify-between py-2 border-b border-[var(--line)]/50 last:border-0"
          >
            <span className="text-sm text-[var(--text-secondary)]">
              {t(`shortcuts.${entry.descriptionKey}`)}
            </span>
            <div className="flex items-center gap-1 shrink-0 ml-4">
              {entry.keys.map((k, i) => (
                <span key={k} className="flex items-center gap-1">
                  {i > 0 && (
                    <span className="text-xs text-[var(--text-secondary)]">
                      /
                    </span>
                  )}
                  <Keybadge label={k} />
                </span>
              ))}
            </div>
          </div>
        ))}
        <PlaytestKeysPointer />
      </div>

      <SingleKeyShortcutsSwitch className="mx-5 mb-4" />

      {/* Footer hint */}
      <div className="px-5 pb-4">
        <p className="text-xs text-[var(--text-secondary)] text-center">
          {t("shortcuts.inactiveHint")}
        </p>
      </div>
    </Modal>
  );
}

interface KeyboardShortcutsTriggerProps {
  /** Classes merged over the footer-link look, such as a toolbar button's. */
  readonly className?: string;
  /** Classes for the visible label, such as `hidden sm:inline` in a narrow toolbar. */
  readonly labelClassName?: string;
}

/**
 * A small ⌨ button that opens the shortcut list. It keeps the list, and its
 * single-key switch, reachable once `?` is turned off.
 */
export function KeyboardShortcutsTrigger({
  className,
  labelClassName,
}: KeyboardShortcutsTriggerProps = {}) {
  const t = useTranslations("common");
  const setShowKeyboardModal = useUIStore((s) => s.setShowKeyboardModal);
  return (
    <button
      type="button"
      onClick={() => setShowKeyboardModal(true)}
      title={t("shortcuts.open")}
      className={cn(
        "flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors",
        className
      )}
    >
      <Keyboard className="w-3.5 h-3.5" />
      <span className={labelClassName}>{t("shortcuts.triggerLabel")}</span>
    </button>
  );
}
