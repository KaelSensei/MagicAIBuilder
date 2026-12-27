"use client";
/**
 * The button that reports one public item to the moderators: a deck, a
 * comment, a review, a player, a card package or a shared deck (I-38
 * requirement 2.1).
 *
 * Community context (ui). The one report button of the site: its page says
 * which item it stands beside, and leaves it out for the item's author. A
 * visitor has it too; the dialog tells them an account is needed. The dialog
 * is in a chunk of its own, loaded on the first press, because hardly any
 * reader needs it and the public pages have no room for a window in their
 * first load.
 *
 * @module components/community/ReportButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Flag, Loader2 } from "lucide-react";
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { ReportTarget } from "@/lib/community/reports/report-contract";

/** The dialog's code, in a chunk of its own. */
const reportDialogCode = onDemandPart("ReportDialog", () =>
  import("./ReportDialog").then((module) => module.ReportDialog)
);

interface ReportButtonProps {
  /** The item, as its page names it. */
  readonly target: ReportTarget;
  readonly className?: string;
  /** The dialog's code; a test passes one it settles by hand. */
  readonly code?: typeof reportDialogCode;
}

/** The button, as quiet as the links it stands beside, and its dialog. */
export function ReportButton({
  target,
  className,
  code = reportDialogCode,
}: ReportButtonProps) {
  const t = useTranslations("deck.report.action");
  const [open, setOpen] = useState(false);
  const dialog = useOnDemandPart(code, open);
  const loading = open && dialog.status === "loading";
  const Icon = loading ? Loader2 : Flag;

  const openReport = () => {
    setOpen(true);
    // After a failure the dialog is still wanted, so only this loads it again.
    void code.load();
  };

  return (
    <>
      <button
        type="button"
        onClick={openReport}
        aria-haspopup="dialog"
        aria-busy={loading}
        className={cn(
          "inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--tone-danger)]",
          TOUCH_MIN_HEIGHT,
          TOUCH_MIN_WIDTH,
          className
        )}
      >
        <Icon
          className={cn(
            "h-3.5 w-3.5 shrink-0",
            loading && "animate-spin motion-reduce:animate-none"
          )}
          aria-hidden="true"
        />
        {t(target.type)}
      </button>
      {open ? <OnDemandLoadStatus status={dialog.status} /> : null}
      {open && dialog.status === "ready" ? (
        <dialog.value target={target} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
