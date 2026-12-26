"use client";
/**
 * The button that opens and closes the card panel (I-37 requirement 6.1), in
 * the bar of the deck's zones, from the width at which the panel fits.
 *
 * Deck building (ui).
 *
 * @module deck/CardPanelToggle
 */
import { PanelRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";

/** The toggle; pressed, it is raised and outlined like a chosen view beside it. */
export function CardPanelToggle() {
  const t = useTranslations("builder.cardPanel");
  const isOpen = useBuilderPanelsPreferencesStore((s) => s.isCardPanelOpen);
  const toggle = useBuilderPanelsPreferencesStore((s) => s.toggleCardPanel);
  return (
    <button
      type="button"
      aria-label={t("name")}
      aria-pressed={isOpen}
      title={t("name")}
      onClick={toggle}
      className="flex min-h-7 min-w-7 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] aria-pressed:bg-[var(--surface)] aria-pressed:text-[var(--text-primary)] aria-pressed:ring-1 aria-pressed:ring-[var(--border)] aria-pressed:ring-inset max-lg:hidden"
    >
      <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}
