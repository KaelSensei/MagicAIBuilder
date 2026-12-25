"use client";
/**
 * The builder's bottom tab bar on phones: Search, Deck and Stats, one panel
 * at a time; a tablet has `BuilderPanelPairBar` in its place. Not a segmented
 * control: it is a full-width tab bar on its own line under the panel
 * (`MOBILE_PANEL_CLASS`), so it covers nothing.
 *
 * @module components/builder/BuilderMobileTabBar
 */
import { useTranslations } from "next-intl";
import { BarChart3, LayoutGrid, Search, type LucideIcon } from "lucide-react";
import { PanelBarButton } from "@/components/builder/PanelBarButton";

/** The builder panel shown on its own below the `md` breakpoint. */
export type BuilderMobilePanel = "search" | "deck" | "stats";

interface MobileTab {
  readonly id: BuilderMobilePanel;
  readonly icon: LucideIcon;
}

/** Labels live under `builder.mobileTabs.<id>`. */
const MOBILE_TABS: readonly MobileTab[] = [
  { id: "search", icon: Search },
  { id: "deck", icon: LayoutGrid },
  { id: "stats", icon: BarChart3 },
];

export interface BuilderMobileTabBarProps {
  /** Panel currently visible below `md`. */
  readonly activePanel: BuilderMobilePanel;
  /** Called with the panel whose tab was pressed. */
  readonly onSelect: (panel: BuilderMobilePanel) => void;
}

/**
 * Bottom tab bar that picks the one builder panel visible below `md`.
 * From `md` up at least two panels sit side by side and the bar is hidden.
 *
 * It pads by no safe-area inset (I-40 requirement 2.1). It sits with the
 * builder's panels inside the body's padding, so the side
 * insets are already kept clear. The deck summary bar sits under it on the
 * builder page and is the one at the screen's edge, so that bar pads by the
 * bottom inset; padding both would leave an empty strip between them.
 */
export function BuilderMobileTabBar({
  activePanel,
  onSelect,
}: BuilderMobileTabBarProps) {
  const t = useTranslations("builder");
  return (
    <div className="relative z-30 flex shrink-0 border-t border-[var(--line)] bg-[var(--surface)]/95 md:hidden">
      {MOBILE_TABS.map((tab) => (
        <PanelBarButton
          key={tab.id}
          active={activePanel === tab.id}
          icons={[tab.icon]}
          label={t(`mobileTabs.${tab.id}`)}
          onPress={() => onSelect(tab.id)}
        />
      ))}
    </div>
  );
}
