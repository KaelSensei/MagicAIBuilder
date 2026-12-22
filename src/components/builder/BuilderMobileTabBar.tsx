"use client";
/**
 * The builder's bottom tab bar on phones and tablets: Search, Deck and Stats,
 * one panel at a time. Not a segmented control: it is a full-width tab bar
 * at the bottom of the panels. On a phone it has its own line under the panel
 * (`MOBILE_PANEL_CLASS`), so it covers nothing; from `sm` it lies over it.
 *
 * @module components/builder/BuilderMobileTabBar
 */
import { useTranslations } from "next-intl";
import { BarChart3, LayoutGrid, Search, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/utils";

/** The builder panel shown on its own below the `lg` breakpoint. */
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
  /** Panel currently visible below `lg`. */
  readonly activePanel: BuilderMobilePanel;
  /** Called with the panel whose tab was pressed. */
  readonly onSelect: (panel: BuilderMobilePanel) => void;
}

/**
 * Bottom tab bar that picks the one builder panel visible below `lg`.
 * From `lg` up the three panels sit side by side and the bar is hidden.
 *
 * The active tab is pressed for screen readers (WCAG 2.2 SC 4.1.2,
 * https://www.w3.org/TR/WCAG22/#name-role-value, read 2026-11-26) and
 * carries a 2 px bar on top, so it does not rely on its fill colour alone
 * (SC 1.4.1, https://www.w3.org/TR/WCAG22/#use-of-color). Each tab is at
 * least 48 px tall (design audit S3, 2026-11-25).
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
    <div className="relative z-30 flex shrink-0 border-t border-[var(--line)] bg-[var(--surface)]/95 sm:absolute sm:right-0 sm:bottom-0 sm:left-0 lg:hidden">
      {MOBILE_TABS.map((tab) => {
        const active = activePanel === tab.id;
        return (
          <button
            type="button"
            key={tab.id}
            aria-pressed={active}
            onClick={() => onSelect(tab.id)}
            className={cn(
              "relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 py-2.5 text-xs transition-colors",
              active
                ? "bg-[var(--accent-soft)] text-[var(--accent-text)] before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-[var(--accent-text)]"
                : "text-[var(--text-secondary)]"
            )}
          >
            <tab.icon className="w-4 h-4" />
            {t(`mobileTabs.${tab.id}`)}
          </button>
        );
      })}
    </div>
  );
}
