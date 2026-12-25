/**
 * The steps of the offline dialog that only say something (I-19): the deck is
 * being read, it could not be saved, or it was deleted.
 *
 * @module components/offline/PlainSteps
 */
import { useTranslations } from "next-intl";
import { CircleAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { SaveRefusal } from "@/lib/offline/save-deck";

/** The deck is being read. */
export function PreparingStep() {
  const t = useTranslations("offline.dialog");
  return (
    <output className="flex items-center gap-2">
      <Loader2
        className="h-4 w-4 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      {t("preparing")}
    </output>
  );
}

/** Why the deck was not saved, what to do, and that nothing changed. */
export function RefusedStep({
  reason,
  onRetry,
}: {
  readonly reason: SaveRefusal;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("offline");
  return (
    <>
      <div role="alert" className="flex gap-2 text-[var(--text-primary)]">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          {t(`failure.${reason}`)} {t("failure.unchanged")}
        </p>
      </div>
      <Button onClick={onRetry} className={TOUCH_MIN_HEIGHT}>
        {t("dialog.tryAgain")}
      </Button>
    </>
  );
}

/** The copy is gone, at the player's request. */
export function DeletedStep() {
  const t = useTranslations("offline.dialog");
  return <output className="block">{t("deleted")}</output>;
}
