"use client";
// Keyboard shortcuts help modal — triggered by "?" or by the ⌨ button
import { useTranslations } from "next-intl";
import { Keyboard } from "lucide-react";
import { BUILDER_SHORTCUTS } from "@/lib/ui/builder-shortcuts";
import { useUIStore } from "@/lib/ui/store";
import { PLAYTEST_SHOW_KEYS_HOTKEY } from "@/lib/playtest/hotkeys";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import { DIALOG_CLOSE_TARGET, DIALOG_POSITION } from "@/components/ui/dialog-layout";
import { Keybadge } from "@/components/layout/Keybadge";
import { SingleKeyShortcutsSwitch } from "@/components/layout/SingleKeyShortcutsSwitch";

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
        {BUILDER_SHORTCUTS.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between py-2 border-b border-[var(--line)]/50 last:border-0"
          >
            <span className="text-sm text-[var(--text-secondary)]">
              {t(`shortcuts.${entry.id}`)}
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
