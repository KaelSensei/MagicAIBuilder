"use client";
/**
 * One handle of the theme as the player edits it: its kind, its value, the
 * "ignore a leading The" switch for a first letter, and a remove button.
 *
 * Deck analysis (ui), I-102 slice 3. The kinds that need card details the
 * deck does not store yet (artist, plane or set, watermark, flavour text) are
 * listed as disabled options with the reason, never as a kind that matches
 * nothing (requirement 6.2).
 *
 * @module components/deck/ThemeHandleRow
 */
import { useId, type Dispatch } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { MAX_HANDLE_LENGTH } from "@/lib/deck/stored-theme";
import {
  PENDING_HANDLE_KINDS,
  STORED_HANDLE_KINDS,
  type HandleChanges,
  type HandleDraft,
  type ThemeDraftAction,
} from "./theme-draft";

/**
 * The class every control of the row shares. `max-w-full`: a menu is as wide as
 * its longest option, and a greyed kind's reason is wider than the panel.
 */
const CONTROL_CLASS = `max-w-full rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-sm text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`;

interface ThemeHandleRowProps {
  readonly handle: HandleDraft;
  /** The handle's position, from 1, as the player reads it */
  readonly number: number;
  readonly dispatch: Dispatch<ThemeDraftAction>;
  /** A save was refused because this handle has no value */
  readonly isRefused: boolean;
}

/** Edits one handle; every control is named after the handle's position. */
export function ThemeHandleRow({
  handle,
  number,
  dispatch,
  isRefused,
}: ThemeHandleRowProps) {
  const errorId = useId();
  const t = useTranslations("builder.theme");
  const edit = (changes: HandleChanges) =>
    dispatch({ type: "editHandle", id: handle.id, changes });

  return (
    <li className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center">
      <select
        aria-label={t("kindLabel", { number })}
        className={CONTROL_CLASS}
        value={handle.kind}
        onChange={(event) => {
          const kind = STORED_HANDLE_KINDS.find(
            (stored) => stored === event.target.value
          );
          if (kind) edit({ kind });
        }}
      >
        {STORED_HANDLE_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {t(`kinds.${kind}`)}
          </option>
        ))}
        {PENDING_HANDLE_KINDS.map((kind) => (
          <option key={kind} value={kind} disabled>
            {t("pendingKind", { kind: t(`kinds.${kind}`) })}
          </option>
        ))}
      </select>
      <input
        type="text"
        aria-label={t("valueLabel", { number })}
        className={CONTROL_CLASS}
        value={handle.value}
        aria-invalid={isRefused}
        aria-describedby={isRefused ? errorId : undefined}
        maxLength={handle.kind === "firstLetter" ? 1 : MAX_HANDLE_LENGTH}
        onChange={(event) => edit({ value: event.target.value })}
      />
      {handle.kind === "firstLetter" ? (
        <label
          className={`flex items-center gap-1 text-xs text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`}
        >
          <input
            type="checkbox"
            checked={handle.ignoreLeadingThe}
            onChange={(event) =>
              edit({ ignoreLeadingThe: event.target.checked })
            }
          />
          {t("ignoreLeadingThe")}
        </label>
      ) : null}
      <button
        type="button"
        aria-label={t("removeLabel", { number })}
        className={`self-start text-xs text-[var(--text-secondary)] underline ${TOUCH_MIN_HEIGHT} ${TOUCH_MIN_WIDTH}`}
        onClick={() => dispatch({ type: "removeHandle", id: handle.id })}
      >
        {t("remove")}
      </button>
      {isRefused ? (
        <p
          id={errorId}
          role="alert"
          className="w-full text-xs text-[var(--tone-danger)]"
        >
          {t("handleWithoutValue", { number })}
        </p>
      ) : null}
    </li>
  );
}
