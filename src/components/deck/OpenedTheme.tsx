"use client";
/**
 * The Theme panel once opened: the player names one to three handles, sees how
 * many of the deck's cards hold them, which do and which do not, and saves the
 * theme with the deck.
 *
 * Deck analysis (ui), I-102 slices 2 and 3. The player chooses the theme; the
 * product never infers one (requirement 1.1). The count follows the editor,
 * saved or not, and runs on the deck the builder holds, with no request.
 * Not responsible for: what is unsaved and the save itself
 * (`use-theme-editor.ts`), matching and counting (`lib/deck/theme-match.ts`,
 * `lib/deck/theme-coverage.ts`), or the lists (`ThemeCoverageView`).
 *
 * @module components/deck/OpenedTheme
 */
import { useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { themeCoverage } from "@/lib/deck/theme-coverage";
import type { Deck } from "@/lib/deck/types";
import { ThemeCoverageView } from "./ThemeCoverageView";
import { ThemeHandleEditor } from "./ThemeHandleEditor";
import { ThemeSaveBar } from "./ThemeSaveBar";
import { themeFromDraft } from "./theme-draft";
import { useThemeEditor } from "./use-theme-editor";

interface OpenedThemeProps {
  /** The deck the builder holds, open in the deck store */
  readonly deck: Deck;
}

/** The theme's editor, its save bar and the deck's coverage of the theme. */
export function OpenedTheme({ deck }: OpenedThemeProps) {
  const t = useTranslations("builder.theme");
  const editor = useThemeEditor(deck);
  const { draft } = editor;
  const handlesRef = useRef<HTMLDivElement>(null);
  const theme = useMemo(() => themeFromDraft(draft), [draft]);
  const coverage = useMemo(
    () => (theme ? themeCoverage(deck, theme) : null),
    [deck, theme]
  );
  const focusValue = (position: number) =>
    handlesRef.current
      ?.querySelectorAll<HTMLInputElement>('input[type="text"]')
      [position]?.focus();

  return (
    <div className="flex flex-col gap-3">
      <div ref={handlesRef}>
        <ThemeHandleEditor
          draft={draft}
          dispatch={editor.dispatch}
          refusedId={editor.refusedId}
        />
      </div>
      <ThemeSaveBar
        state={editor.state}
        onSave={() => {
          const refused = editor.save();
          if (refused !== null) focusValue(refused);
        }}
        onDiscard={editor.discard}
      />
      {theme && coverage ? (
        <ThemeCoverageView
          theme={theme}
          coverage={coverage}
          deck={deck}
          onChangeHandles={() => focusValue(0)}
        />
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">{t("noHandle")}</p>
      )}
    </div>
  );
}
