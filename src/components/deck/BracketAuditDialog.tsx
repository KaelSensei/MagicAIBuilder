"use client";
/**
 * The bracket audit dialog (I-77 slice 2, requirement 2.7): the estimate as a
 * visible sum, from the official floors and the heuristic terms down to the
 * cards behind each count, every count with its badge, and what the estimate
 * cannot see.
 *
 * Deck building (ui), opened by `BracketAuditButton`, which owns the open
 * state. The shared `Modal` gives the dialog its name, its focus trap, Escape,
 * and focus back on the button when it closes; it fits a 360 px screen and
 * scrolls. The audit reads the one assessment `explainBracket` computed for
 * the badge and computes nothing; only `BracketAuditRulesChange` reads the open
 * deck.
 *
 * @module deck/BracketAuditDialog
 */
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import { BracketAuditBlindSpots } from "./BracketAuditBlindSpots";
import { BracketAuditFloors } from "./BracketAuditFloors";
import { BracketAuditHeuristic } from "./BracketAuditHeuristic";
import { BracketAuditRulesChange } from "./BracketAuditRulesChange";
import { BracketAuditSummary } from "./BracketAuditSummary";
import { AUDIT_BODY_CONTAINER } from "./bracket-audit-layout";
import { useBracketCountDetail } from "./use-bracket-count-detail";

/** What the audit reads. */
interface BracketAuditProps {
  /** The deck's assessment, the one the badge shows the estimate of. */
  readonly assessment: BracketAssessment;
  /** The bracket the owner set by hand, kept beside the estimate (I-77 1.6). */
  readonly manualBracket: BracketLevel | null;
  /** The deck's target bracket; a declared 5 adds the cEDH line (1.3). */
  readonly targetBracket: BracketLevel | null;
}

/** What the audit dialog shows, and whether it is open. */
export interface BracketAuditDialogProps extends BracketAuditProps {
  /** Whether the dialog is open; closed, it renders nothing. */
  readonly open: boolean;
  /** Called when the player closes the dialog (Escape, the close button, a press outside). */
  readonly onClose: () => void;
}

/** The "Bracket estimate audit" dialog around the audit of one assessment. */
export function BracketAuditDialog({
  open,
  onClose,
  ...audit
}: BracketAuditDialogProps) {
  const t = useTranslations("deck.bracketAudit");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      maxWidth="max-w-2xl"
      className="flex max-h-[90dvh] flex-col"
    >
      <BracketAudit {...audit} />
    </Modal>
  );
}

/** The audit itself, in reading order: result, newest rules change, floors, heuristic, blind spots. */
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
      <BracketAuditRulesChange />
      <BracketAuditFloors assessment={assessment} countDetail={countDetail} />
      <BracketAuditHeuristic
        assessment={assessment}
        countDetail={countDetail}
      />
      <BracketAuditBlindSpots assessment={assessment} />
    </div>
  );
}
