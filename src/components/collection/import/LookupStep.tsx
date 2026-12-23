"use client";
/**
 * The wait of a collection import, while the file's cards are looked up.
 *
 * Collection context, page UI. Scryfall takes two requests of 75 cards a second,
 * so a file of 20,000 different cards takes over two minutes.
 *
 * @module components/collection/import/LookupStep
 */
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/Button";
import { StepFooter, TOUCH_TARGET } from "./StepFooter";
import type { ImportStep } from "./use-collection-import";

/** How many rows are settled, with a way out; or that the lookup failed, with a retry. */
export function LookupStep({
  step: { chosen, settled, failed },
  onCancel,
  onRetry,
}: {
  readonly step: Extract<ImportStep, { readonly kind: "lookup" }>;
  readonly onCancel: () => void;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("collection.import.lookup");
  const total = chosen.file.records.length;
  const progress = t("progress", { settled, total });
  return (
    <>
      <Dialog.Description className="text-[var(--text-secondary)]">
        {t("hint")}
      </Dialog.Description>
      {failed ? (
        <p role="alert" className="text-[var(--tone-danger)]">
          {t("failed")}
        </p>
      ) : (
        <div className="space-y-2">
          <progress
            className="block h-2 w-full accent-[var(--accent)]"
            aria-label={progress}
            max={total}
            value={settled}
          />
          <p className="tabular-nums">{progress}</p>
        </div>
      )}
      <StepFooter>
        <Button variant="secondary" className={TOUCH_TARGET} onClick={onCancel}>
          {t("cancel")}
        </Button>
        {failed && (
          <Button className={TOUCH_TARGET} onClick={onRetry}>
            {t("retry")}
          </Button>
        )}
      </StepFooter>
    </>
  );
}
