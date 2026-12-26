"use client";

import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { CopyByHand } from "@/components/ui/CopyByHand";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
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
 *
 * A copy the browser refuses leaves the text in a field to copy by hand: the
 * shared cards show as a count, so the page has no list of them to select. The
 * refusal takes a line of its own after the button, in a row that wraps.
 */
export function ComparisonCopyButton({
  label,
  rows,
}: ComparisonCopyButtonProps) {
  const t = useTranslations("deck.comparison");
  const [copied, copy, refused] = useCopyToClipboard();
  if (rows.length === 0) return null;

  const name = copied ? t("copied") : label;
  const text = comparisonSectionText(rows);

  return (
    <>
      <button
        type="button"
        onClick={() => void copy(text)}
        aria-label={name}
        title={name}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]",
          TOUCH_MIN_HEIGHT,
          TOUCH_MIN_WIDTH
        )}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
      {refused && <CopyByHand text={text} />}
    </>
  );
}
