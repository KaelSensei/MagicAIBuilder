"use client";

import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import {
  comparisonSectionText,
  type ComparisonTextRow,
} from "@/lib/deck/comparison-text";

interface ComparisonCopyButtonProps {
  /** The button's accessible name at rest, which says which section it copies. */
  readonly label: string;
  readonly rows: readonly ComparisonTextRow[];
}

/**
 * Copies one section of the deck comparison as text (I-08, US-08-14-02).
 * Renders nothing for a section without a row, which has nothing to copy.
 */
export function ComparisonCopyButton({
  label,
  rows,
}: ComparisonCopyButtonProps) {
  const t = useTranslations("deck.comparison");
  const [copied, copy] = useCopyToClipboard();
  if (rows.length === 0) return null;

  const name = copied ? t("copied") : label;

  return (
    <button
      type="button"
      onClick={() => void copy(comparisonSectionText(rows))}
      aria-label={name}
      title={name}
      className="shrink-0 rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
    </button>
  );
}
