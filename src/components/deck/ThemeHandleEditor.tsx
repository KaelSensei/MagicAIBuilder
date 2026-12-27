"use client";
/**
 * The theme's settings in the Theme panel: one to three handles, whether a
 * card must match any or every handle, and whether basic lands are counted.
 *
 * Deck analysis (ui), I-102 slice 3, requirements 2.1 and 2.3. Every control
 * is a native form element with a name, so the whole editor works from the
 * keyboard, and 44 px high for a finger (I-117 requirement 6.1). The rows stack under 640 px.
 *
 * @module components/deck/ThemeHandleEditor
 */
import { useId, type Dispatch } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { MAX_HANDLES } from "@/lib/deck/stored-theme";
import type { DeckTheme } from "@/lib/deck/theme-match";
import { ThemeHandleRow } from "./ThemeHandleRow";
import type { ThemeDraft, ThemeDraftAction } from "./theme-draft";

/** The two ways handles combine, "any" first as the default (I-102 2.1). */
const MATCH_MODES: readonly DeckTheme["match"][] = ["any", "all"];

interface ThemeHandleEditorProps {
  readonly draft: ThemeDraft;
  readonly dispatch: Dispatch<ThemeDraftAction>;
  /** The row a save was refused for, since it has no value */
  readonly refusedId: number | null;
}

/** Edits the theme the panel counts and saves. */
export function ThemeHandleEditor({
  draft,
  dispatch,
  refusedId,
}: ThemeHandleEditorProps) {
  const t = useTranslations("builder.theme");
  const matchName = useId();

  return (
    <div className="flex flex-col gap-3">
      {/* A fieldset is at least as wide as its content unless told otherwise. */}
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="text-xs font-medium text-[var(--text-secondary)]">
          {t("handlesLegend")}
        </legend>
        <ol className="flex flex-col gap-2">
          {draft.handles.map((handle, position) => (
            <ThemeHandleRow
              key={handle.id}
              handle={handle}
              number={position + 1}
              dispatch={dispatch}
              isRefused={handle.id === refusedId}
            />
          ))}
        </ol>
        {draft.handles.length < MAX_HANDLES ? (
          <button
            type="button"
            className={`self-start text-xs font-medium text-[var(--text-primary)] underline ${TOUCH_MIN_HEIGHT}`}
            onClick={() => dispatch({ type: "addHandle" })}
          >
            {t("add")}
          </button>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">
            {t("maxHandles")}
          </p>
        )}
      </fieldset>
      <fieldset className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <legend className="text-xs font-medium text-[var(--text-secondary)]">
          {t("matchLegend")}
        </legend>
        {MATCH_MODES.map((mode) => (
          <label
            key={mode}
            className={`flex items-center gap-1 text-sm text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`}
          >
            <input
              type="radio"
              name={matchName}
              value={mode}
              checked={draft.match === mode}
              onChange={() => dispatch({ type: "setMatch", match: mode })}
            />
            {t(`match.${mode}`)}
          </label>
        ))}
      </fieldset>
      <label
        className={`flex items-center gap-1 text-sm text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`}
      >
        <input
          type="checkbox"
          checked={draft.countBasics}
          onChange={(event) =>
            dispatch({
              type: "setCountBasics",
              countBasics: event.target.checked,
            })
          }
        />
        {t("countBasics")}
      </label>
    </div>
  );
}
