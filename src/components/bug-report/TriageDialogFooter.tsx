"use client";
/**
 * The end of both dialogs of a problem report: why nothing was saved, and the
 * two buttons.
 *
 * @module components/bug-report/TriageDialogFooter
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { TriageRefusal } from "./use-save-triage";

interface TriageDialogFooterProps {
  readonly saving: boolean;
  readonly refusal: TriageRefusal | null;
  readonly onCancel: () => void;
}

/** Cancel, and the form's submit button. */
export function TriageDialogFooter({
  saving,
  refusal,
  onCancel,
}: TriageDialogFooterProps) {
  const t = useTranslations("problemReport.triage");
  return (
    <div className="space-y-3">
      {refusal === null ? null : (
        <ErrorLine className="text-sm">{t(`refusals.${refusal}`)}</ErrorLine>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
        {/* Not disabled while it saves: the button would lose the focus. */}
        <Button type="submit" aria-disabled={saving}>
          {t(saving ? "saving" : "save")}
        </Button>
      </div>
    </div>
  );
}
