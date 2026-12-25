"use client";
/**
 * The offline dialog once a deck is saved (I-19 slices 2 and 5): its size and
 * date, the images that are missing, and what to do with the copy.
 *
 * @module components/offline/SavedStep
 */
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { OfflineDeckSave } from "@/hooks/useOfflineDeckSave";
import { offlinePagePath } from "@/lib/offline/cache-policy";
import type { OfflineCopy } from "@/lib/offline/copy-store";
import { DeleteCopyButton } from "./DeleteCopyButton";
import { useOfflineText } from "./use-offline-text";

interface OfCopy {
  readonly copy: OfflineCopy;
}

/** The copy's date and size, and how many of its images are missing. */
export function SavedCopyFacts({ copy }: OfCopy) {
  const t = useTranslations("offline.dialog");
  const { size, moment } = useOfflineText();
  return (
    <div className="space-y-1 text-[var(--text-primary)]">
      <p>
        {t("savedOn", { date: moment(copy.savedAt), size: size(copy.bytes) })}
      </p>
      {copy.missingPictures > 0 ? (
        <p>{t("missing", { count: copy.missingPictures })}</p>
      ) : null}
    </div>
  );
}

/** Opens the copy, or deletes it. */
export function SavedCopyActions({
  copy,
  onDelete,
}: OfCopy & { readonly onDelete: () => Promise<void> }) {
  const t = useTranslations("offline.dialog");
  return (
    <>
      {/* Not a `Link`: the page stands apart from the app and loads whole. */}
      <a
        href={offlinePagePath(copy.locale)}
        className={cn(
          buttonVariants({ variant: "secondary" }),
          TOUCH_MIN_HEIGHT
        )}
      >
        {t("open")}
      </a>
      <DeleteCopyButton name={copy.deck.name} onDelete={onDelete} />
    </>
  );
}

interface SavedStepProps extends OfCopy {
  readonly readableUntil: number;
  readonly save: Pick<OfflineDeckSave, "complete" | "remove">;
}

/** The end of a download. */
export function SavedStep({ copy, readableUntil, save }: SavedStepProps) {
  const t = useTranslations("offline.dialog");
  const { moment } = useOfflineText();
  return (
    <>
      <output className="block text-base font-semibold text-[var(--text-primary)]">
        {t("saved", { name: copy.deck.name })}
      </output>
      <SavedCopyFacts copy={copy} />
      <p>{t("readableUntil", { date: moment(readableUntil) })}</p>
      <div className="flex flex-wrap gap-2">
        {copy.missingPictures > 0 ? (
          <Button
            onClick={() => void save.complete()}
            className={TOUCH_MIN_HEIGHT}
          >
            {t("retryMissing")}
          </Button>
        ) : null}
        <SavedCopyActions copy={copy} onDelete={save.remove} />
      </div>
    </>
  );
}
