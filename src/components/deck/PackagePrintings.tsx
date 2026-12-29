"use client";
/**
 * The choice of printings above the button that adds a card package (I-57 slice 8).
 *
 * Deck building (ui).
 *
 * @module deck/PackagePrintings
 */
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type {
  CopiedPrintingsChoice as PrintingsChoice,
  CopiedPrintingsRefusal,
} from "@/lib/deck/copied-printings";
import { CopiedPrintingsChoice } from "./CopiedPrintingsChoice";

interface PackagePrintingsProps {
  /** Null for a player who saved no printing rule: nothing to choose, and nothing said (D-46). */
  readonly choice: PrintingsChoice | null;
  readonly refusal: CopiedPrintingsRefusal | null;
  readonly isApplying: boolean;
  readonly onChange: (choice: PrintingsChoice) => void;
}

/** Which printings the cards take, why the last try added none, and the wait while the rule chooses. */
export function PackagePrintings({
  choice,
  refusal,
  isApplying,
  onChange,
}: PackagePrintingsProps) {
  const t = useTranslations("deck");
  if (choice === null) return null;
  return (
    <div className="space-y-1 pt-2 text-xs text-[var(--text-secondary)]">
      <CopiedPrintingsChoice
        origin="package"
        choice={choice}
        disabled={isApplying}
        onChange={onChange}
      />
      {refusal && (
        <ErrorLine>{t(`copiedPrintings.${refusal}.package`)}</ErrorLine>
      )}
      {isApplying && choice === "rule" && (
        <output className="block">{t("printingRule.loading")}</output>
      )}
    </div>
  );
}
