"use client";
/**
 * The Compare button of a build, and the lazy entry to its dialog (I-55 3.6).
 *
 * Deck building (ui), loaded with `BuildScreen`. The comparison and the swap list arrive with the
 * dialog, once the screen is idle or the button is pressed.
 *
 * @module builder/builds/CompareBuildsSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { CompareBuildsDialogProps } from "./CompareBuildsDialog";

/** The dialog's code, in a chunk of its own. */
export const compareBuildsCode = onDemandPart("CompareBuildsDialog", () =>
  import("./CompareBuildsDialog").then((module) => module.CompareBuildsDialog)
);

/** The button, and the dialog it opens. */
export function CompareBuildsButton(
  props: Omit<CompareBuildsDialogProps, "open" | "onClose">
) {
  const t = useTranslations("builder.builds.compare");
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <ArrowLeftRight className="h-4 w-4" aria-hidden />
        {t("open")}
      </Button>
      <OnDemandDialog
        part={compareBuildsCode}
        open={isOpen}
        title={t("title")}
        onClose={close}
      >
        {(CompareBuildsDialog) => (
          <CompareBuildsDialog {...props} open={isOpen} onClose={close} />
        )}
      </OnDemandDialog>
    </>
  );
}
