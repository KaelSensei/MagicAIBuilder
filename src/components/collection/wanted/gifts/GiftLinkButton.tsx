"use client";
/**
 * "Share for gifts", with the dialog it opens.
 *
 * Collection context (ui). The dialog and its requests load on the press, so the page's first load
 * holds only the button.
 *
 * @module components/collection/wanted/gifts/GiftLinkButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";

const dialogCode = onDemandPart("GiftLinkDialog", () =>
  import("./GiftLinkDialog").then((module) => module.GiftLinkDialog)
);

export function GiftLinkButton() {
  const t = useTranslations("collection.wanted.giftLink");
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setIsOpen(true)}>
        <Gift className="size-4" aria-hidden="true" />
        {t("open")}
      </Button>
      <OnDemandDialog
        part={dialogCode}
        open={isOpen}
        title={t("title")}
        onClose={close}
      >
        {(GiftLinkDialog) => <GiftLinkDialog open={isOpen} onClose={close} />}
      </OnDemandDialog>
    </>
  );
}
