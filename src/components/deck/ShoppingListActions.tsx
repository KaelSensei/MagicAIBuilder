"use client";
/**
 * The shopping list's two ways out: copy the cards to buy now as text, or
 * download them as CSV. A copy the browser refuses points to the CSV.
 *
 * Collection (ui), inside `ShoppingListModal`, which decides what to buy now.
 *
 * @module deck/ShoppingListActions
 */
import { Check, Copy, Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { formatAcquisitionCsv } from "@/lib/collection/acquisition-csv";
import {
  formatShoppingListText,
  type ShoppingListItem,
} from "@/lib/collection/shopping-list";
import { downloadTextFile } from "@/lib/download-text-file";
import { underscoreFileStem } from "@/lib/text/slug";

interface ShoppingListActionsProps {
  /** The cards planned for now; both buttons are off without one. */
  readonly items: readonly ShoppingListItem[];
  /** Names the CSV file. */
  readonly deckName: string;
}

/** Copy and CSV, side by side, with the refusal of a copy under them. */
export function ShoppingListActions({
  items,
  deckName,
}: ShoppingListActionsProps) {
  const t = useTranslations("deck.buyList");
  const [copied, copy, refused] = useCopyToClipboard();

  const handleExportCsv = () => {
    downloadTextFile(
      formatAcquisitionCsv(items),
      `${underscoreFileStem(deckName)}-buy-now.csv`,
      "text/csv"
    );
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void copy(formatShoppingListText(items))}
          disabled={items.length === 0}
          className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border border-[var(--line)] hover:border-[var(--border)] text-sm text-[var(--text-primary)] transition-colors disabled:opacity-40"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[var(--tone-success)]" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          {copied ? t("copied") : t("copyBuyNow")}
        </button>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={items.length === 0}
          className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-sm font-medium transition-colors disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" />
          {t("exportBuyNowCsv")}
        </button>
      </div>
      {refused && <CopyRefusedNotice instead="download" />}
    </>
  );
}
