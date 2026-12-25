"use client";
/**
 * The action that saves a deck for offline reading (I-19 requirement 1.1), on
 * a deck of My Decks and on the deck's page for its owner. Never in the
 * builder, which cannot work offline.
 *
 * @module components/offline/OfflineDeckButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { HardDriveDownload } from "lucide-react";
import { areOfflineDecksOn } from "@/lib/offline/offline-switch";
import { OfflineDeckDialogSlot } from "./OfflineDeckDialogSlot";

interface OfflineDeckButtonProps {
  readonly deck: { readonly id: string; readonly name: string };
  /** An icon alone, named after the deck, for a place that lists decks. */
  readonly iconOnly?: boolean;
  readonly className?: string;
}

/** The button and its dialog; nothing while the feature is switched off. */
export function OfflineDeckButton({
  deck,
  iconOnly = false,
  className,
}: OfflineDeckButtonProps) {
  const t = useTranslations("offline");
  const [isOpen, setIsOpen] = useState(false);
  if (!areOfflineDecksOn()) return null;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={
          iconOnly ? t("actionNamed", { name: deck.name }) : undefined
        }
        onClick={() => setIsOpen(true)}
        className={className}
      >
        <HardDriveDownload className="h-3.5 w-3.5" aria-hidden="true" />
        {iconOnly ? null : t("action")}
      </button>
      {isOpen ? (
        <OfflineDeckDialogSlot deck={deck} onClose={() => setIsOpen(false)} />
      ) : null}
    </>
  );
}
