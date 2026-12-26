"use client";
/**
 * A sheet from the bottom edge of a phone: its title, its close button and its
 * content. From `sm` up it is a centred box (`dialog-layout`).
 *
 * Shared UI, for dialogs that load on demand: the builder's "Deck view" and
 * More sheets.
 *
 * @module ui/PhoneSheet
 */
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";

/** Props of {@link PhoneSheet}. */
export interface PhoneSheetProps {
  /** Names the sheet. */
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * The sheet, open for as long as it is mounted. Closed, it gives the focus back
 * to what opened it, unless what an action of the sheet opened has taken it.
 */
export function PhoneSheet({ title, onClose, children }: PhoneSheetProps) {
  const tCommon = useTranslations("common");
  const { onOpenAutoFocus, onCloseAutoFocus } = useDialogFocusReturn();
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={(event) => {
            if (document.activeElement !== document.body)
              event.preventDefault();
            else onCloseAutoFocus(event);
          }}
          className={cn(
            DIALOG_POSITION,
            "overflow-y-auto rounded-t-xl border border-[var(--line)] bg-[var(--surface)] sm:max-w-md sm:rounded-xl"
          )}
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] py-1 pr-2 pl-4">
            <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label={tCommon("actions.close")}
              className={cn(
                DIALOG_CLOSE_TARGET,
                "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
