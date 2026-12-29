"use client";
/**
 * The button of My Decks that looks for decks kept twice (I-55 2.4).
 *
 * Deck building (ui). In the page's first load, so the dialog arrives in a chunk of its own. The
 * decks are compared once the player presses the button, never before.
 *
 * @module deck/similar-decks/SimilarDecksButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";

/** The dialog's code, in a chunk of its own. */
export const similarDecksCode = onDemandPart("SimilarDecksDialog", () =>
  import("./SimilarDecksDialog").then((module) => module.SimilarDecksDialog)
);

/** Props of {@link SimilarDecksButton}. */
export interface SimilarDecksButtonProps {
  /** A build was made, or refused because a deck changed: the library is to be read again. */
  readonly onCreated: () => void;
}

/** The button, with the dialog it opens. */
export function SimilarDecksButton({ onCreated }: SimilarDecksButtonProps) {
  const t = useTranslations("deck.similar");
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button
        variant="ghost"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="h-8 px-2.5 py-0 font-normal [@media(pointer:coarse)]:h-11"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        {t("open")}
      </Button>
      <OnDemandDialog
        part={similarDecksCode}
        open={isOpen}
        title={t("title")}
        onClose={close}
      >
        {(SimilarDecksDialog) => (
          <SimilarDecksDialog
            open={isOpen}
            onClose={close}
            onCreated={onCreated}
          />
        )}
      </OnDemandDialog>
    </>
  );
}
