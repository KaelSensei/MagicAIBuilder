"use client";
/**
 * The builder's Bulk Edit action: the button in the deck's title bar and the
 * dialog it opens.
 *
 * Deck building (ui). The button owns whether the dialog is open; the dialog
 * itself loads on demand through `BulkEditModalSlot`, so it stays out of the
 * builder's first load (I-71 slice 7, `perf-budgets.json`).
 *
 * @module deck/BulkEditButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import type { Deck } from "@/lib/deck/types";
import { BulkEditModalSlot } from "./BulkEditModalSlot";

interface BulkEditButtonProps {
  /** The deck to edit as text. */
  readonly deck: Deck;
  /** The classes of the toolbar the button sits in. */
  readonly className?: string;
}

/** Opens the deck as plain text; its label shows from `sm` up. */
export function BulkEditButton({ deck, className }: BulkEditButtonProps) {
  const t = useTranslations("builder");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={className}
        title={t("actions.bulkEdit")}
      >
        <FileText className="w-3 h-3" />
        <span className="hidden sm:inline">{t("actionLabels.bulkEdit")}</span>
      </button>
      <BulkEditModalSlot deck={deck} open={open} onOpenChange={setOpen} />
    </>
  );
}
