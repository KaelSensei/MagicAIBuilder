"use client";

/**
 * The validator's verdict on a generated deck (I-02 slice 3).
 *
 * Passed, corrected and rejected are words, not colours. The correction
 * count, or the rejection, is the first thing in the section (requirement
 * 2.3). A corrected list reuses the correction lines; a rejection lists the
 * rules and offers no deck, because none was saved.
 *
 * @module deck/BuildVerdictPanel
 */
import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";
import type { ShownBuildVerdict } from "@/lib/ai/build-verdict";
import { GeneratedDeckCorrections } from "./GeneratedDeckCorrections";

type DeckCorrection = ComponentProps<
  typeof GeneratedDeckCorrections
>["corrections"][number];

interface BuildVerdictPanelProps {
  readonly verdict: ShownBuildVerdict<DeckCorrection>;
  /** Opens the saved deck. Absent when the verdict is rejected. */
  readonly onOpenDeck?: () => void;
}

/**
 * Renders one generated-deck verdict.
 *
 * @param props - the verdict, and the control that opens a saved deck
 */
export function BuildVerdictPanel({
  verdict,
  onOpenDeck,
}: BuildVerdictPanelProps) {
  const t = useTranslations("deck");

  if (verdict.status === "corrected") {
    return (
      <div className="flex flex-col gap-3 w-full">
        <p className="text-center text-sm font-semibold text-[var(--text-primary)]">
          {t("wizard.verdictCorrected")}
        </p>
        <GeneratedDeckCorrections
          corrections={verdict.corrections}
          onOpenDeck={onOpenDeck}
        />
      </div>
    );
  }

  if (verdict.status === "passed") {
    return (
      <section
        aria-labelledby="build-verdict-passed-title"
        className="flex flex-col gap-4 w-full max-w-md mx-auto"
      >
        <h2
          id="build-verdict-passed-title"
          className="text-xl font-bold text-[var(--text-primary)] text-center"
        >
          {t("wizard.verdictPassedTitle")}
        </h2>
        <p className="text-sm text-[var(--text-secondary)] text-center">
          {t("wizard.verdictPassedDetail")}
        </p>
        {onOpenDeck && (
          <button
            type="button"
            onClick={onOpenDeck}
            className="self-center px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white"
          >
            {t("wizard.openDeck")}
          </button>
        )}
      </section>
    );
  }

  const rules = verdict.rules.length > 0 ? verdict.rules : [t("wizard.verdictNoRule")];
  return (
    <section
      aria-labelledby="build-verdict-rejected-title"
      className="flex flex-col gap-4 w-full max-w-md mx-auto"
    >
      <h2
        id="build-verdict-rejected-title"
        className="text-xl font-bold text-[var(--text-primary)] text-center"
      >
        {t("wizard.verdictRejectedTitle")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)] text-center">
        {t("wizard.verdictRejectedDetail")}
      </p>
      <ul className="flex flex-col gap-2 text-sm text-[var(--text-primary)]">
        {rules.map((rule) => (
          <li
            key={rule}
            className="px-3 py-2 rounded-lg border border-[var(--border)]"
          >
            {rule}
          </li>
        ))}
      </ul>
    </section>
  );
}
