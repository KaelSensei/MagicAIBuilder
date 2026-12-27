"use client";
/**
 * The dialog that reports one public item: a reason, what is wrong, the
 * sender's good-faith statement, then the reference of the report (I-38
 * requirements 2.2 to 2.5).
 *
 * Community context (ui). `ReportButton` loads it on demand. The browser says
 * which item it is; the server finds it, decides who may report it and holds
 * its address. The dialog promises no outcome and no delay: neither is decided.
 *
 * @module components/community/ReportDialog
 */
import { useContext, useEffect, useRef, useState } from "react";
import { SessionContext } from "next-auth/react";
import { useTranslations } from "next-intl";
import { AccountRequired } from "@/components/deck/DeckActionRefusal";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { Modal } from "@/components/ui/Modal";
import type {
  ReportReceipt,
  ReportTarget,
} from "@/lib/community/reports/report-contract";
import { ReportForm } from "./ReportForm";

interface ReportDialogProps {
  readonly target: ReportTarget;
  readonly onClose: () => void;
}

/** What became of the report, with the reference to quote. */
function ReportAcknowledged({
  receipt,
  onClose,
}: {
  readonly receipt: ReportReceipt;
  readonly onClose: () => void;
}) {
  const t = useTranslations("deck.report");
  const outcome = useRef<HTMLDivElement>(null);
  // The form took the focused button with it: the answer takes the focus, so
  // a screen reader reads it and the keyboard stays in the dialog.
  useEffect(() => outcome.current?.focus(), []);

  return (
    <div className="space-y-4">
      <div ref={outcome} tabIndex={-1} className="space-y-1 outline-none">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          {receipt.status === "pending" ? t("submitted") : t("alreadyClosed")}
        </p>
        <p className="text-sm text-[var(--text-secondary)]">
          {t("reference", { reference: receipt.reference })}
        </p>
      </div>
      <Button variant="secondary" onClick={onClose} className="w-full">
        {t("close")}
      </Button>
    </div>
  );
}

/** The dialog, open for as long as it is mounted. */
export function ReportDialog({ target, onClose }: ReportDialogProps) {
  const t = useTranslations("deck.report");
  const [receipt, setReceipt] = useState<ReportReceipt | null>(null);
  const signedOut = useContext(SessionContext)?.status === "unauthenticated";

  const content = () => {
    if (receipt) {
      return <ReportAcknowledged receipt={receipt} onClose={onClose} />;
    }
    if (signedOut) {
      return (
        <AccountRequired message={t("accountRequired")} className="text-sm" />
      );
    }
    return <ReportForm target={target} onSent={setReceipt} />;
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t(`title.${target.type}`)}
      maxWidth="max-w-md"
      className={MODAL_PHONE_SHEET}
    >
      <div className="p-5">{content()}</div>
    </Modal>
  );
}
