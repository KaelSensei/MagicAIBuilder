"use client";
/**
 * The export dialog's line naming the files a share link cannot feed, and why
 * (I-50 requirement 5.2): they need each card's printing, which the link's
 * allowlist leaves out.
 *
 * Deck interchange, UI, inside `ExportModal`. Not responsible for deciding
 * which targets those are (`viewerExportOffer`).
 *
 * @module components/deck/ExportWithheldTargets
 */
import { useFormatter, useTranslations } from "next-intl";

interface ExportWithheldTargetsProps {
  /** The display names of the targets left out, in the dialog's order. */
  readonly labels: readonly string[];
}

/** The line, or nothing when every target is offered. */
export function ExportWithheldTargets({ labels }: ExportWithheldTargetsProps) {
  const t = useTranslations("deck.export");
  const format = useFormatter();
  if (labels.length === 0) return null;
  return (
    <p className="border-t border-[var(--line)] pt-3 text-xs text-[var(--text-secondary)]">
      {t("withheld", { formats: format.list(labels, { type: "conjunction" }) })}
    </p>
  );
}
