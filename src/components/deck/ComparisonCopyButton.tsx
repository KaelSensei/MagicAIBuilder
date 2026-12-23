"use client";

import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { textAreaShellClassName } from "@/components/ui/Input";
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
  const tClipboard = useTranslations("common.clipboard");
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
        className="shrink-0 rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
      {refused && (
        <div className="basis-full space-y-2">
          <CopyRefusedNotice instead="select" />
          <textarea
            readOnly
            value={text}
            aria-label={tClipboard("textToCopy")}
            onFocus={(event) => event.currentTarget.select()}
            className={cn(
              textAreaShellClassName,
              "h-24 resize-none font-mono text-xs"
            )}
          />
        </div>
      )}
    </>
  );
}
