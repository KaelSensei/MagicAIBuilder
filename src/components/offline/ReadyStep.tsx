"use client";
/**
 * The offline dialog before a download (I-19 requirements 1.3 and 4.1): the
 * size, who can open the copy and until when, and the deck it would replace.
 *
 * @module components/offline/ReadyStep
 */
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { OfflineDeckSave } from "@/hooks/useOfflineDeckSave";
import type { SavePlan } from "@/lib/offline/save-deck";
import { SavedCopyFacts, SavedCopyActions } from "./SavedStep";
import { useOfflineText } from "./use-offline-text";

interface ReadyStepProps {
  readonly plan: SavePlan;
  readonly deckId: string;
  readonly save: Pick<OfflineDeckSave, "start" | "remove">;
}

/** What pressing the button will do, in its own label. */
function startLabel({
  hasCopy,
  replaces,
}: {
  readonly hasCopy: boolean;
  readonly replaces: boolean;
}) {
  if (replaces) return "replace";
  return hasCopy ? "refresh" : "start";
}

/** The cost and the choice. Nothing is downloaded before the press. */
export function ReadyStep({ plan, deckId, save }: ReadyStepProps) {
  const t = useTranslations("offline.dialog");
  const { size, moment } = useOfflineText();
  const { current } = plan;
  const replaces = current !== null && current.deck.id !== deckId;

  return (
    <>
      <p>{t("intro")}</p>
      {current && !replaces ? <SavedCopyFacts copy={current} /> : null}
      <div>
        <p className="text-base font-semibold text-[var(--text-primary)]">
          {t("size", { size: size(plan.estimatedBytes) })}
        </p>
        <p>{t("sizeDetail", { count: plan.picturesToFetch })}</p>
      </div>
      <p>
        {t("privacy")}{" "}
        {t("readableUntil", { date: moment(plan.readableUntil) })}
      </p>
      {replaces ? (
        <p className="font-medium text-[var(--text-primary)]">
          {t("replaces", { name: current.deck.name })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => void save.start(plan)}
          className={TOUCH_MIN_HEIGHT}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {t(startLabel({ hasCopy: current !== null, replaces }))}
        </Button>
        {current ? (
          <SavedCopyActions copy={current} onDelete={save.remove} />
        ) : null}
      </div>
    </>
  );
}
