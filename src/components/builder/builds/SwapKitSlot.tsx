"use client";
/**
 * The button of the swap kit in the list of a deck's builds, and the lazy entry to its dialog
 * (I-55 7.4).
 *
 * Deck building (ui), loaded with `BuildsDialog`. The kit, the sheets and the printing arrive in a
 * chunk of their own.
 *
 * @module builder/builds/SwapKitSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { SwapKitDialogProps } from "./SwapKitDialog";

/** The dialog's code, in a chunk of its own. */
export const swapKitCode = onDemandPart("SwapKitDialog", () =>
  import("./SwapKitDialog").then((module) => module.SwapKitDialog)
);

/** The button, and the dialog it opens. */
export function SwapKitButton(
  props: Omit<SwapKitDialogProps, "open" | "onClose">
) {
  const t = useTranslations("builder.builds.swap");
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <Repeat className="h-4 w-4" aria-hidden />
        {t("open")}
      </Button>
      <OnDemandDialog
        part={swapKitCode}
        open={isOpen}
        title={t("title")}
        onClose={close}
      >
        {(SwapKitDialog) => (
          <SwapKitDialog {...props} open={isOpen} onClose={close} />
        )}
      </OnDemandDialog>
    </>
  );
}
