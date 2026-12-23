"use client";
/**
 * The last step of a collection import: exactly what it would change, before
 * anything is written (I-26 requirement 3).
 *
 * Collection context, page UI. The numbers follow the chosen mode, and the plan
 * shown is the one the confirmation sends.
 *
 * @module components/collection/import/PreviewStep
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/Button";
import {
  planImport,
  type ImportMode,
  type ImportPlan,
} from "@/lib/collection/import/import-plan";
import { MAX_COLLECTION_ROWS } from "@/lib/collection/row-limits";
import { LeftOutSection } from "./LeftOutSection";
import { ModeChoice } from "./ModeChoice";
import { PlanSections } from "./PlanSections";
import { PreviewNotes } from "./PreviewNotes";
import { StepFooter, TOUCH_TARGET } from "./StepFooter";
import type { PreviewState } from "./use-collection-import";

/** The preview, its mode, and the confirmation. */
export function PreviewStep({
  preview: { chosen, prepared, owned, saving, notice },
  onBack,
  onConfirm,
}: {
  readonly preview: PreviewState;
  readonly onBack: () => void;
  readonly onConfirm: (plan: ImportPlan) => void;
}) {
  const t = useTranslations("collection.import");
  const [mode, setMode] = useState<ImportMode>("replace");
  const plan = useMemo(
    () => planImport({ owned, cards: prepared.cards, mode }),
    [owned, prepared.cards, mode]
  );
  const changes = plan.created.length + plan.changed.length;
  return (
    <>
      <Dialog.Description className="break-words text-[var(--text-secondary)]">
        {t("file", { name: chosen.name, rows: chosen.file.records.length })}
      </Dialog.Description>
      {notice && (
        <p role="alert" className="text-[var(--tone-danger)]">
          {t(`preview.notice.${notice}`, { max: MAX_COLLECTION_ROWS })}
        </p>
      )}
      <ModeChoice mode={mode} disabled={saving} onChange={setMode} />
      <PlanSections plan={plan} cards={prepared.cards} />
      <LeftOutSection file={chosen.file} leftOut={prepared.leftOut} />
      <PreviewNotes prepared={prepared} plan={plan} />
      {changes === 0 && (
        <p className="font-medium">
          {t(
            prepared.cards.length === 0
              ? "preview.nothingFound"
              : "preview.nothing"
          )}
        </p>
      )}
      <StepFooter>
        <Button
          variant="secondary"
          className={TOUCH_TARGET}
          disabled={saving}
          onClick={onBack}
        >
          {t("preview.back")}
        </Button>
        <Button
          className={TOUCH_TARGET}
          disabled={saving || changes === 0}
          onClick={() => onConfirm(plan)}
        >
          {saving
            ? t("preview.saving")
            : t("preview.confirm", { count: changes })}
        </Button>
      </StepFooter>
    </>
  );
}
