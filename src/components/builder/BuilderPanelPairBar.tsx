"use client";
/**
 * The bar under the builder's panels on a tablet held upright, 768 to 1023 px
 * wide, where two panels fit: the search and the deck, or the deck and its
 * stats (I-117 requirement 3.4). A phone has `BuilderPhoneToolbar` in its place.
 *
 * @module components/builder/BuilderPanelPairBar
 */
import { useTranslations } from "next-intl";
import { BarChart3, LayoutGrid, Search, type LucideIcon } from "lucide-react";
import { PanelBarButton } from "@/components/builder/PanelBarButton";
import type { BesidePanel } from "@/lib/ui/builder-panels-preferences";

interface PanelPair {
  readonly beside: BesidePanel;
  /** In the order the panels stand on screen. */
  readonly icons: readonly LucideIcon[];
}

/** Labels live under `builder.panelPairs.<beside>`. */
const PANEL_PAIRS: readonly PanelPair[] = [
  { beside: "search", icons: [Search, LayoutGrid] },
  { beside: "stats", icons: [LayoutGrid, BarChart3] },
];

/** Props of {@link BuilderPanelPairBar}. */
export interface BuilderPanelPairBarProps {
  /** The panel shown beside the deck. */
  readonly beside: BesidePanel;
  /** Called with the panel to show beside the deck. */
  readonly onSelect: (beside: BesidePanel) => void;
}

/**
 * Picks the pair of panels on screen, and says which one it is. The bar stays
 * in place whatever the pair, so the pressed button keeps the focus.
 */
export function BuilderPanelPairBar({
  beside,
  onSelect,
}: BuilderPanelPairBarProps) {
  const t = useTranslations("builder.panelPairs");
  return (
    <fieldset
      aria-label={t("label")}
      className="relative z-30 col-span-2 hidden min-w-0 border-t border-[var(--line)] bg-[var(--surface)]/95 md:max-lg:flex"
    >
      {PANEL_PAIRS.map((pair) => (
        <PanelBarButton
          key={pair.beside}
          active={pair.beside === beside}
          icons={pair.icons}
          label={t(pair.beside)}
          onPress={() => onSelect(pair.beside)}
        />
      ))}
    </fieldset>
  );
}
