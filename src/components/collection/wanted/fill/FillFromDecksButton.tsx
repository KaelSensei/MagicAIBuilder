"use client";
/**
 * "Fill from my decks", with the dialog it opens.
 *
 * Collection context (ui). The dialog and its requests load on the press, so the page's first load
 * holds only the button.
 *
 * @module components/collection/wanted/fill/FillFromDecksButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import type { WantedListWrites } from "@/hooks/useWantedList";
import { onDemandPart } from "@/lib/async/on-demand-part";

const dialogCode = onDemandPart("FillFromDecksDialog", () =>
  import("./FillFromDecksDialog").then((module) => module.FillFromDecksDialog)
);

export function FillFromDecksButton({
  writeMany,
}: {
  readonly writeMany: WantedListWrites["many"];
}) {
  const t = useTranslations("collection.wanted.fill");
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setIsOpen(true)}>
        <ListChecks className="size-4" aria-hidden="true" />
        {t("open")}
      </Button>
      <OnDemandDialog
        part={dialogCode}
        open={isOpen}
        title={t("title")}
        onClose={close}
      >
        {(FillFromDecksDialog) => (
          <FillFromDecksDialog
            open={isOpen}
            onClose={close}
            writeMany={writeMany}
          />
        )}
      </OnDemandDialog>
    </>
  );
}
