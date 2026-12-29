"use client";
/**
 * "Show help panels again" on Settings → Account: takes back every dismissal of
 * a "What's this" panel (I-64 requirement 5.3).
 *
 * @module components/settings/HelpPanelsSection
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useHelpPanelChanges } from "@/hooks/useHelpPanels";

/** The section that says what the panels are and shows them all again. */
export function HelpPanelsSection() {
  const t = useTranslations("settings.account.helpPanels");
  const headingId = useId();
  const { showAgain } = useHelpPanelChanges();
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">(
    "idle"
  );

  async function restore() {
    setState("busy");
    setState((await showAgain()) ? "done" : "failed");
  }

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        id={headingId}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p>{t("explain")}</p>
      <Button
        variant="secondary"
        size="md"
        aria-disabled={state === "busy"}
        onClick={() => {
          if (state !== "busy") void restore();
        }}
      >
        {t("button")}
      </Button>
      <output className="block text-[var(--text-primary)] empty:sr-only">
        {state === "done" && t("done")}
      </output>
      {state === "failed" && (
        <ErrorLine className="text-sm">{t("failed")}</ErrorLine>
      )}
    </section>
  );
}
