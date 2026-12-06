"use client";
/**
 * The bracket audit, opened in one action from the builder's bracket badge
 * (I-77 slice 2, requirement 2.7): the estimate as a visible sum, from the
 * official floors and the heuristic terms down to the cards behind each
 * count, every count with its badge, and what the estimate cannot see.
 *
 * Deck building (ui), inside `BracketIndicator`. The shared `Modal` gives the
 * dialog its name, its focus trap, Escape, and focus back on the button when
 * it closes; it fits a 360 px screen and scrolls. The audit reads the one
 * assessment `explainBracket` computed for the badge and computes nothing.
 *
 * Not responsible for: the frozen audit link (slice 5) or contesting a
 * classification (slice 11).
 *
 * @module deck/BracketAuditButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import { BracketAuditBlindSpots } from "./BracketAuditBlindSpots";
import { BracketAuditFloors } from "./BracketAuditFloors";
import { BracketAuditHeuristic } from "./BracketAuditHeuristic";
import { BracketAuditSummary } from "./BracketAuditSummary";
import { AUDIT_BODY_CONTAINER } from "./bracket-audit-layout";
import { useBracketCountDetail } from "./use-bracket-count-detail";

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
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("title")}
        maxWidth="max-w-2xl"
        className="flex max-h-[90dvh] flex-col"
      >
        <BracketAudit
          assessment={assessment}
          manualBracket={manualBracket}
          targetBracket={targetBracket}
        />
      </Modal>
    </>
  );
}

interface BracketAuditProps {
  readonly assessment: BracketAssessment;
  readonly manualBracket: BracketLevel | null;
  readonly targetBracket: BracketLevel | null;
}

/** The audit itself, in reading order: result, floors, heuristic, blind spots. */
function BracketAudit({
  assessment,
  manualBracket,
  targetBracket,
}: BracketAuditProps) {
  const countDetail = useBracketCountDetail(assessment);
  return (
    <div
      className={cn(
        AUDIT_BODY_CONTAINER,
        "space-y-4 overflow-y-auto px-5 py-4 text-sm [overflow-wrap:anywhere]"
      )}
    >
      <BracketAuditSummary
        assessment={assessment}
        manualBracket={manualBracket}
        targetBracket={targetBracket}
      />
      <BracketAuditFloors assessment={assessment} countDetail={countDetail} />
      <BracketAuditHeuristic
        assessment={assessment}
        countDetail={countDetail}
      />
      <BracketAuditBlindSpots assessment={assessment} />
    </div>
  );
}
