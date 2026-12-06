"use client";
/**
 * The bracket audit, opened in one action from the builder's bracket badge
 * (I-77 slice 2, requirement 2.7): the estimate as a visible sum, from the
 * official floors and the heuristic terms down to the cards behind each
 * count, every count with its badge, and what the estimate cannot see.
 *
 * Deck building (ui), inside `BracketIndicator`. The button owns the open
 * state; `BracketAuditDialog` is the dialog itself, with its focus trap,
 * Escape and focus back on the button when it closes. The dialog is loaded
 * on demand, so the audit stays out of the builder's first load (I-71
 * slice 7, `perf-budgets.json`).
 *
 * Not responsible for: the frozen audit link (slice 5) or contesting a
 * classification (slice 11).
 *
 * @module deck/BracketAuditButton
 */
import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";

/**
 * `BracketAuditDialog`, loaded on demand, with the same props: the `Modal`
 * and the audit body arrive together, in a chunk of their own that loads
 * after the builder's.
 *
 * Until the chunk arrives the dialog renders nothing. A press made before
 * then is kept in `open`, and the dialog opens, with focus inside, as soon
 * as the chunk lands.
 */
const BracketAuditDialog = dynamic(
  () =>
    import("./BracketAuditDialog").then((module) => module.BracketAuditDialog),
  { loading: () => null }
);

interface BracketAuditButtonProps {
  /** The deck's assessment, the one the badge shows the estimate of. */
  readonly assessment: BracketAssessment;
  /** The bracket the owner set by hand, kept beside the estimate (I-77 1.6). */
  readonly manualBracket?: BracketLevel | null;
  /** The deck's target bracket; a declared 5 adds the cEDH line (1.3). */
  readonly targetBracket?: BracketLevel | null;
}

/** The "How is this estimated?" button and the audit dialog it opens. */
export function BracketAuditButton({
  assessment,
  manualBracket = null,
  targetBracket = null,
}: BracketAuditButtonProps) {
  const t = useTranslations("deck.bracketAudit");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-6 text-xs text-[var(--accent-text)] underline underline-offset-2 hover:text-[var(--text-primary)]"
      >
        {t("open")}
      </button>
      <BracketAuditDialog
        open={open}
        onClose={() => setOpen(false)}
        assessment={assessment}
        manualBracket={manualBracket}
        targetBracket={targetBracket}
      />
    </>
  );
}
