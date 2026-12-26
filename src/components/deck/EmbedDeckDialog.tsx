"use client";
/**
 * The dialog that hands out the code of a public deck's embed (I-36 slice 3),
 * loaded on demand by the button that opens it.
 *
 * Community context (ui). `EmbedDialogWindow` is its window alone, which the
 * builder's share menu fills after checking that the deck is public
 * (`OwnerEmbedDialog`).
 *
 * @module components/deck/EmbedDeckDialog
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import {
  EmbedSnippetPanel,
  type EmbedSnippetPanelProps,
} from "./EmbedSnippetPanel";

interface EmbedDialogWindowProps {
  readonly onClose: () => void;
  /** Where focus goes when the control that opened the dialog has left the page. */
  readonly returnFocusFallback?: () => HTMLElement | null;
  readonly children: ReactNode;
}

/** The window: a sheet on a phone, and it scrolls when the screen is short. */
export function EmbedDialogWindow({
  children,
  ...modal
}: EmbedDialogWindowProps) {
  const t = useTranslations("deck.embed");
  return (
    <Modal
      open
      title={t("title")}
      className={cn(MODAL_PHONE_SHEET, "max-h-dvh overflow-y-auto")}
      {...modal}
    >
      <div className="p-5">{children}</div>
    </Modal>
  );
}

/** What a button that opens the dialog tells it. */
export interface EmbedDeckDialogProps extends EmbedSnippetPanelProps {
  readonly onClose: () => void;
}

/** The dialog of a deck known to be public, open for as long as it is mounted. */
export function EmbedDeckDialog({ onClose, ...deck }: EmbedDeckDialogProps) {
  return (
    <EmbedDialogWindow onClose={onClose}>
      <EmbedSnippetPanel {...deck} />
    </EmbedDialogWindow>
  );
}
