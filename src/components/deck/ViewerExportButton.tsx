"use client";
/**
 * The Export button of a public or shared deck's page (I-50 requirement 5.2):
 * anyone who can read the deck can export it, with no account and no copy.
 *
 * Deck interchange, UI, shared by the public deck page and the share page.
 * The dialog, its window (`Modal`) and the exporters are in a chunk of their
 * own, loaded on the first press: most visitors only read the deck, and
 * neither page has room for a window in its first load. So this is not an
 * `OnDemandDialog`, which brings the window with the page: until the code has
 * arrived the button says it is loading, and after a failure it is the way to
 * try again.
 *
 * @module components/deck/ViewerExportButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandState } from "@/lib/async/on-demand-part";
import type { ViewerExportSource } from "@/lib/deck/viewer-export-deck";

/** The dialog's code, in a chunk of its own. */
const viewerExportCode = onDemandPart("ViewerExportDialog", () =>
  import("./ViewerExportDialog").then((module) => module.ViewerExportDialog)
);

interface ViewerExportButtonProps {
  /** The deck as its page received it. */
  readonly deck: ViewerExportSource;
  readonly className?: string;
  /** The dialog's code; a test passes one it settles by hand. */
  readonly code?: typeof viewerExportCode;
}

/** The button, dressed as the quiet buttons it stands beside, and its dialog. */
export function ViewerExportButton({
  deck,
  className,
  code = viewerExportCode,
}: ViewerExportButtonProps) {
  const t = useTranslations("deck.export");
  const [open, setOpen] = useState(false);
  const dialog = useOnDemandPart(code, open);
  const loading = open && dialog.status === "loading";
  const Icon = loading ? Loader2 : Download;

  const openExport = () => {
    setOpen(true);
    // After a failure the dialog is still wanted, so only this loads it again.
    void code.load();
  };

  return (
    <>
      <Button
        variant="secondary"
        onClick={openExport}
        aria-haspopup="dialog"
        aria-busy={loading}
        className={cn("[@media(pointer:coarse)]:min-h-11", className)}
      >
        <Icon
          className={cn(
            "h-4 w-4",
            loading && "animate-spin motion-reduce:animate-none"
          )}
          aria-hidden="true"
        />
        {t("open")}
      </Button>
      {open ? <LoadStatus status={dialog.status} /> : null}
      {open && dialog.status === "ready" ? (
        <dialog.value source={deck} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

/** What the button's look cannot say: the load is under way, or it failed. */
function LoadStatus({
  status,
}: {
  readonly status: OnDemandState<unknown>["status"];
}) {
  const t = useTranslations("common.onDemand");
  if (status === "loading") {
    return <output className="sr-only">{t("loading")}</output>;
  }
  if (status !== "failed") return null;
  return (
    <p role="alert" className="mt-2 text-sm text-[var(--text-secondary)]">
      {t("failed")}
    </p>
  );
}
