"use client";
/**
 * "Paste a list" and "Copy or download", with the dialogs they open.
 *
 * Collection context (ui). The decklist reader, the card lookup and both dialogs load on demand, so
 * the page's first load holds only the buttons.
 *
 * @module components/collection/wanted/WantedTextButtons
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardPaste, FileText } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import type { WantedListWrites } from "@/hooks/useWantedList";
import { onDemandPart } from "@/lib/async/on-demand-part";

const pasteDialogCode = onDemandPart("PasteWantedDialog", () =>
  import("./PasteWantedDialog").then((module) => module.PasteWantedDialog)
);
const textDialogCode = onDemandPart("WantedTextDialog", () =>
  import("./WantedTextDialog").then((module) => module.WantedTextDialog)
);

interface WantedTextButtonsProps {
  /** An empty list has no text to give. */
  readonly isEmpty: boolean;
  readonly onPaste: WantedListWrites["paste"];
}

export function WantedTextButtons({
  isEmpty,
  onPaste,
}: WantedTextButtonsProps) {
  const t = useTranslations("collection.wanted");
  const [opened, setOpened] = useState<"paste" | "text" | null>(null);
  const close = () => setOpened(null);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpened("paste")}>
        <ClipboardPaste className="size-4" aria-hidden="true" />
        {t("paste.open")}
      </Button>
      {!isEmpty && (
        <Button variant="secondary" onClick={() => setOpened("text")}>
          <FileText className="size-4" aria-hidden="true" />
          {t("export.open")}
        </Button>
      )}
      <OnDemandDialog
        part={pasteDialogCode}
        open={opened === "paste"}
        title={t("paste.title")}
        onClose={close}
      >
        {(PasteWantedDialog) => (
          <PasteWantedDialog
            open={opened === "paste"}
            onClose={close}
            onPaste={onPaste}
          />
        )}
      </OnDemandDialog>
      <OnDemandDialog
        part={textDialogCode}
        open={opened === "text"}
        title={t("export.title")}
        onClose={close}
      >
        {(WantedTextDialog) => (
          <WantedTextDialog open={opened === "text"} onClose={close} />
        )}
      </OnDemandDialog>
    </>
  );
}
