"use client";
/**
 * A decklist edited as plain text, and saved as one change.
 *
 * Deck building (ui). The field, the line count, the progress line and what the parser left out are
 * the same wherever a list is edited so: the main build (`BulkEditModal`) and a build of the deck
 * (`BuildBulkEditModal`). Each gives its deck and saves the text its own way.
 *
 * @module deck/BulkEditDialog
 */
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { DIALOG_POSITION } from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";
import { ImportLeftOutTags } from "@/components/deck/ImportLeftOutTags";
import { ImportZeroCopyLines } from "@/components/deck/ImportZeroCopyLines";
import { decklistExample } from "@/lib/deck/decklist-example";
import {
  BulkEditButtons,
  BulkEditHeader,
  SaveStatusMessage,
} from "./BulkEditParts";
import { useEditedList, type EditedListHost } from "./use-edited-list";

/** Props of {@link BulkEditDialog}. */
export interface BulkEditDialogProps extends EditedListHost {
  readonly title: string;
}

/** The dialog, controlled by its host. */
export function BulkEditDialog({ title, ...host }: BulkEditDialogProps) {
  const { deck, open, onOpenChange } = host;
  const t = useTranslations("deck");
  const list = useEditedList(host);
  const { text, status, message } = list;
  const focusReturn = useDialogFocusReturn();
  const lineCount = text.split("\n").filter((line) => line.trim()).length;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : list.close())}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content
          {...focusReturn}
          className={cn(
            DIALOG_POSITION,
            "sm:w-[580px] sm:max-w-[95vw] sm:max-h-[90vh] bg-[var(--surface)] border border-[var(--line)] rounded-t-lg sm:rounded-lg shadow-2xl p-6 flex flex-col gap-4"
          )}
        >
          <BulkEditHeader title={title} format={deck.format} />
          {/* No `min-h-0`: in a low window the field would lie under the buttons. */}
          <div className="flex flex-col gap-1 flex-1">
            <textarea
              className="w-full flex-1 min-h-[55vh] bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] resize-none font-mono leading-relaxed"
              // The sample list is no name (WCAG 2.2 SC 1.3.1, 4.1.2).
              aria-label={t("bulkEdit.fieldLabel")}
              placeholder={decklistExample(deck.format)}
              value={text}
              onChange={(e) => list.type(e.target.value)}
              disabled={status === "saving"}
              spellCheck={false}
            />
            {/* Line counter */}
            <p className="text-xs text-[var(--text-secondary)] text-right">
              {t("bulkEdit.lineCount", { count: lineCount })}
            </p>
          </div>

          {message && <SaveStatusMessage status={status} message={message} />}
          <ImportLeftOutTags lines={list.taggedLines} />
          <ImportZeroCopyLines names={list.zeroCopyNames} />
          <BulkEditButtons
            status={status}
            hasText={text.trim() !== ""}
            onCancel={list.close}
            onSave={() => void list.save()}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
