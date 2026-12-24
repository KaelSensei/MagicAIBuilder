"use client";
/**
 * The collection page's "Set" control: it names the set shown, opens the list
 * of the sets owned, and has a button that shows every set again (I-06).
 *
 * Collection context, page UI. The list and its lookup load on demand, so the
 * page's first load holds only these two buttons.
 *
 * @module components/collection/CollectionSetFilter
 */
import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, X } from "lucide-react";
import { fieldShellClassName } from "@/components/ui/Input";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { CollectionSetFilterProps } from "./collection-set-props";

/** The list's code, in a chunk of its own. */
export const collectionSetDialogCode = onDemandPart("CollectionSetDialog", () =>
  import("./CollectionSetDialog").then((module) => module.CollectionSetDialog)
);

const FIELD_CLASS = cn(fieldShellClassName, TOUCH_MIN_HEIGHT, "h-10");

/** "Set: All sets", or the set shown and the button that removes it. */
export function CollectionSetFilter({
  rows,
  chosen,
  onChoose,
}: CollectionSetFilterProps) {
  const t = useTranslations("collection.set");
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  // Safari gives a pressed button no focus, so the list records no opener there.
  const returnFocusFallback = useCallback(() => control.current, []);
  const shown = chosen
    ? t("named", { name: chosen.name, code: chosen.code.toUpperCase() })
    : t("all");

  return (
    <div className="flex min-w-0 gap-1">
      <button
        ref={control}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          FIELD_CLASS,
          "flex min-w-0 flex-1 items-center justify-between gap-2 px-3 sm:max-w-72"
        )}
      >
        <span className="truncate">{t("control", { set: shown })}</span>
        <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      {chosen && (
        <button
          type="button"
          aria-label={t("clear")}
          title={t("clear")}
          onClick={() => {
            onChoose(null);
            // This button leaves the page with the set.
            control.current?.focus();
          }}
          className={cn(
            FIELD_CLASS,
            TOUCH_MIN_WIDTH,
            "flex w-10 shrink-0 items-center justify-center"
          )}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <OnDemandDialog
        part={collectionSetDialogCode}
        open={open}
        title={t("title")}
        onClose={close}
        returnFocusFallback={returnFocusFallback}
      >
        {(CollectionSetDialog) => (
          <CollectionSetDialog
            open={open}
            onClose={close}
            returnFocusFallback={returnFocusFallback}
            rows={rows}
            chosen={chosen}
            onChoose={onChoose}
          />
        )}
      </OnDemandDialog>
    </div>
  );
}
