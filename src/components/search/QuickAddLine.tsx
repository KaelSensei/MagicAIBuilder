"use client";
/**
 * The line a player types in quick add, before and after the palette's code
 * has arrived (I-37, I-71 slice 7).
 *
 * Card catalog, quick add. The palette renders it with its keys and its
 * results; `QuickAddPaletteSlot` renders it alone, in the builder's first load,
 * so that what is typed right after Ctrl+K is kept. The host owns the text.
 *
 * @module search/QuickAddLine
 */
import type { ComponentPropsWithRef } from "react";
import { useTranslations } from "next-intl";

interface QuickAddLineProps extends Pick<
  ComponentPropsWithRef<"input">,
  "ref" | "onKeyDown" | "aria-activedescendant"
> {
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  /** Whether results are listed under the line. */
  readonly expanded: boolean;
  /** The id of the list of results; none while the palette loads. */
  readonly listId?: string;
}

/** The combobox, named as the dialog is; 44 px high for a finger. */
export function QuickAddLine({
  text,
  onTextChange,
  expanded,
  listId,
  ...field
}: Readonly<QuickAddLineProps>) {
  const t = useTranslations("search.quickAdd");
  return (
    <input
      {...field}
      type="text"
      role="combobox"
      aria-expanded={expanded}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-label={t("title")}
      placeholder={t("placeholder")}
      value={text}
      onChange={(event) => onTextChange(event.target.value)}
      className="w-full rounded-[var(--lumen-radius-lg)] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
    />
  );
}
