"use client";
/**
 * The offline dialog during a download (I-19 requirement 1.3): how far it is,
 * and the way to stop it.
 *
 * @module components/offline/DownloadStep
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { SaveProgress } from "@/lib/offline/save-deck";

/** A screen reader hears the progress at each quarter, not at each image. */
const ANNOUNCED_PARTS = 4;

/** The part of the download that is done, in quarters, as a percentage. */
function announcedPercent({ done, total }: SaveProgress): number {
  if (total === 0) return 0;
  return Math.floor((done / total) * ANNOUNCED_PARTS) * (100 / ANNOUNCED_PARTS);
}

/** The bar, the count and Cancel. */
export function DownloadStep({
  progress,
  onCancel,
}: {
  readonly progress: SaveProgress;
  readonly onCancel: () => void;
}) {
  const t = useTranslations("offline.dialog");
  const { done, total } = progress;

  return (
    <>
      <div className="space-y-1.5">
        <progress
          aria-label={t("progress")}
          value={done}
          max={Math.max(total, 1)}
          className="h-2 w-full accent-[var(--accent)]"
        />
        <p className="text-[var(--text-primary)] tabular-nums">
          {t("progressCount", { done, total })}
        </p>
      </div>
      <output className="sr-only">
        {t("progressPercent", { percent: announcedPercent(progress) })}
      </output>
      <p>{t("keepOpen")}</p>
      <Button
        variant="secondary"
        onClick={onCancel}
        className={TOUCH_MIN_HEIGHT}
      >
        {t("cancel")}
      </Button>
    </>
  );
}
