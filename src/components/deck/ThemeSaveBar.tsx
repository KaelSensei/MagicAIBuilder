"use client";
/**
 * The Theme panel's save bar: where the theme on screen stands, said in words
 * and to a screen reader, and the two buttons that save it or go back to the
 * stored one (I-102 slice 2).
 *
 * Deck analysis (ui). The buttons are `aria-disabled` rather than `disabled`
 * while there is nothing to save, so that the player who pressed one keeps
 * the focus.
 *
 * @module components/deck/ThemeSaveBar
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { ThemeEditorState } from "./use-theme-editor";

interface ThemeSaveBarProps {
  readonly state: ThemeEditorState;
  readonly onSave: () => void;
  readonly onDiscard: () => void;
}

/** The class of a button with nothing to do; it still takes the focus. */
const IDLE_CLASS = "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

/** Says whether the theme is saved, and saves or discards the changes. */
export function ThemeSaveBar({ state, onSave, onDiscard }: ThemeSaveBarProps) {
  const t = useTranslations("builder.theme");
  const isIdle = state !== "changed" && state !== "removed";

  return (
    <div className="flex flex-col gap-2">
      <output className="block text-xs text-[var(--text-secondary)]">
        {t(`state.${state}`)}
      </output>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className={IDLE_CLASS}
          aria-disabled={isIdle}
          onClick={onSave}
        >
          {t("save")}
        </Button>
        <Button
          variant="ghost"
          className={IDLE_CLASS}
          aria-disabled={isIdle}
          onClick={onDiscard}
        >
          {t("discard")}
        </Button>
      </div>
    </div>
  );
}
