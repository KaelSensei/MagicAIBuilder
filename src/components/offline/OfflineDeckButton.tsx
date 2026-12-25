"use client";
/**
 * The action that saves a deck for offline reading (I-19 requirement 1.1), on
 * a deck of My Decks and on the deck's page for its owner. Never in the
 * builder, which cannot work offline.
 *
 * The dialog and its window (`Modal`) load on the first press: the public
 * deck's page has no room for a window in its first load. So this is not an
 * `OnDemandDialog`, which brings the window with the page: until the code has
 * arrived the button says it is loading, and after a failure it is the way to
 * try again, as `ViewerExportButton` does beside it.
 *
 * @module components/offline/OfflineDeckButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { HardDriveDownload, Loader2 } from "lucide-react";
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import { areOfflineDecksOn } from "@/lib/offline/offline-switch";
import type { OfflineDeckDialog } from "./OfflineDeckDialog";

/** The dialog's code, in a chunk of its own. */
const offlineDeckDialogCode = onDemandPart("OfflineDeckDialog", () =>
  import("./OfflineDeckDialog").then((module) => module.OfflineDeckDialog)
);

interface OfflineDeckButtonProps {
  readonly deck: { readonly id: string; readonly name: string };
  /** An icon alone, named after the deck, for a place that lists decks. */
  readonly iconOnly?: boolean;
  readonly className?: string;
  /** The dialog's code; a test passes one it settles by hand. */
  readonly code?: OnDemandPart<typeof OfflineDeckDialog>;
}

/** The button and its dialog; nothing while the feature is switched off. */
export function OfflineDeckButton(props: OfflineDeckButtonProps) {
  return areOfflineDecksOn() ? <SwitchedOnButton {...props} /> : null;
}

function SwitchedOnButton({
  deck,
  iconOnly = false,
  className,
  code = offlineDeckDialogCode,
}: OfflineDeckButtonProps) {
  const t = useTranslations("offline");
  const [isOpen, setIsOpen] = useState(false);
  const dialog = useOnDemandPart(code, isOpen);
  const isLoading = isOpen && dialog.status === "loading";
  const Icon = isLoading ? Loader2 : HardDriveDownload;

  const open = () => {
    setIsOpen(true);
    // After a failure the dialog is still wanted, so only this loads it again.
    void code.load();
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-busy={isLoading}
        aria-label={
          iconOnly ? t("actionNamed", { name: deck.name }) : undefined
        }
        onClick={open}
        className={className}
      >
        <Icon
          className={cn(
            "h-3.5 w-3.5",
            isLoading && "animate-spin motion-reduce:animate-none"
          )}
          aria-hidden="true"
        />
        {iconOnly ? null : t("action")}
      </button>
      {isOpen ? <OnDemandLoadStatus status={dialog.status} /> : null}
      {isOpen && dialog.status === "ready" ? (
        <dialog.value deck={deck} onClose={() => setIsOpen(false)} />
      ) : null}
    </>
  );
}
