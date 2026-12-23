"use client";
/**
 * One list of the import preview: its count as a heading that folds, and its
 * rows, a hundred at a time, since a file can bring 20,000.
 *
 * Collection context, page UI.
 *
 * @module components/collection/import/PreviewSection
 */
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_TARGET } from "./StepFooter";
import { cn } from "@/components/ui/utils";

const ROWS_SHOWN = 100;

interface PreviewSectionProps<Item> {
  /** The heading, with the count. */
  readonly title: string;
  readonly items: readonly Item[];
  readonly itemKey: (item: Item) => string;
  readonly renderItem: (item: Item) => ReactNode;
  /** Folded at first; open unless told otherwise. */
  readonly folded?: boolean;
  /** Drawn between the heading and the rows. */
  readonly children?: ReactNode;
}

/** The section; nothing when it has no rows. */
export function PreviewSection<Item>({
  title,
  items,
  itemKey,
  renderItem,
  folded = false,
  children,
}: PreviewSectionProps<Item>) {
  const t = useTranslations("collection.import.preview");
  const [shown, setShown] = useState(ROWS_SHOWN);
  if (items.length === 0) return null;
  const next = Math.min(ROWS_SHOWN, items.length - shown);
  return (
    <details open={!folded} className="border-t border-[var(--line)] pt-3">
      <summary className="cursor-pointer font-medium [@media(pointer:coarse)]:py-3">
        {title}
      </summary>
      {children}
      <ul className="mt-2 max-h-56 divide-y divide-[var(--line)] overflow-y-auto">
        {items.slice(0, shown).map((item) => (
          <li
            key={itemKey(item)}
            className="flex items-baseline justify-between gap-3 py-1.5"
          >
            {renderItem(item)}
          </li>
        ))}
      </ul>
      {next > 0 && (
        <button
          type="button"
          onClick={() => setShown((count) => count + ROWS_SHOWN)}
          className={cn(
            TOUCH_TARGET,
            "mt-1 py-1 text-xs text-[var(--text-secondary)] underline hover:text-[var(--text-primary)]"
          )}
        >
          {t("more", { count: next })}
        </button>
      )}
    </details>
  );
}
