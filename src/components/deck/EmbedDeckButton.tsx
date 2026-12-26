"use client";
/**
 * The "Embed" button of the public deck page: the code that shows the deck in
 * a blog or an article (I-36 requirement 2.1). Anyone may take it, as anyone
 * may already link the page.
 *
 * Community context (ui). The dialog and its window (`Modal`) are in a chunk of
 * their own, loaded on the first press, as `ViewerExportButton` does: the page
 * has no room for a window in its first load (`perf-budgets.json`). An owner can
 * also open the page of their private deck, so theirs is the dialog that asks
 * whether the deck is public.
 *
 * @module components/deck/EmbedDeckButton
 */
import { useState, type ComponentType } from "react";
import { CodeXml } from "lucide-react";
import { useTranslations } from "next-intl";
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { EmbedDeckDialogProps } from "./EmbedDeckDialog";

/** The dialog's code, in a chunk of its own. */
const embedDialogCode = onDemandPart("EmbedDeckDialog", () =>
  import("./EmbedDeckDialog").then((module) => module.EmbedDeckDialog)
);

/** The owner's, which asks the server first. */
const ownerEmbedDialogCode = onDemandPart("OwnerEmbedDialog", () =>
  import("./OwnerEmbedDialog").then((module) => module.OwnerEmbedDialog)
);

interface EmbedDeckButtonProps {
  readonly deckId: string;
  readonly deckName: string;
  readonly isOwner: boolean;
  /** The look of the row of links the button stands in. */
  readonly className: string;
}

/** The button, its dialog, and the refusal on a line of its own after the row's links. */
export function EmbedDeckButton({
  deckId,
  deckName,
  isOwner,
  className,
}: EmbedDeckButtonProps) {
  const t = useTranslations("deck.embed");
  const code: OnDemandPart<ComponentType<EmbedDeckDialogProps>> = isOwner
    ? ownerEmbedDialogCode
    : embedDialogCode;
  const [open, setOpen] = useState(false);
  const dialog = useOnDemandPart(code, open);

  const openDialog = () => {
    setOpen(true);
    // After a failure the dialog is still wanted, so only this loads it again.
    void code.load();
  };

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-haspopup="dialog"
        aria-busy={open && dialog.status === "loading"}
        className={className}
      >
        <CodeXml className="h-3.5 w-3.5" aria-hidden="true" />
        {t("open")}
      </button>
      {open ? (
        <OnDemandLoadStatus
          status={dialog.status}
          className="order-last basis-full"
        />
      ) : null}
      {open && dialog.status === "ready" ? (
        <dialog.value
          deckId={deckId}
          deckName={deckName}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
