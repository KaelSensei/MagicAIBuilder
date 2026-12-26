/**
 * Which of the builder's three panels show at each width, as Tailwind classes:
 * one on a phone, two on a tablet held upright (I-117 requirement 3.4), three
 * from `lg` up. The classes decide, not the browser's width read in
 * JavaScript, so every panel stays mounted when the window changes size: its
 * text and its open edit stay with it (`keep-panel-scroll.ts` keeps its scroll).
 *
 * @module components/builder/panel-layout
 */
import { cn } from "@/components/ui/utils";
import type { BesidePanel } from "@/lib/ui/builder-panels-preferences";

/** The builder panel shown on its own below the `md` breakpoint. */
export type BuilderMobilePanel = "search" | "deck" | "stats";

/** The panels on screen below `lg`. */
export interface PanelsOnScreen {
  /** The one panel of a phone. */
  readonly phonePanel: BuilderMobilePanel;
  /** The panel beside the deck on a tablet. */
  readonly beside: BesidePanel;
}

/** Hides `panel` at the widths that leave it out. */
export function panelVisibilityClass(
  panel: BuilderMobilePanel,
  { phonePanel, beside }: PanelsOnScreen
): string {
  return cn(
    panel !== phonePanel && "max-md:hidden",
    panel !== "deck" && panel !== beside && "md:max-lg:hidden"
  );
}

/**
 * On a tablet, the two panels over their bar, the one beside the deck 300 px
 * wide as from `lg` up. The loading skeletons share it, so that nothing moves
 * when the deck arrives.
 */
export function tabletPanelsClass(beside: BesidePanel): string {
  return cn(
    "md:max-lg:grid md:max-lg:grid-rows-[minmax(0,1fr)_auto]",
    beside === "search"
      ? "md:max-lg:grid-cols-[300px_minmax(0,1fr)]"
      : "md:max-lg:grid-cols-[minmax(0,1fr)_300px]"
  );
}

/**
 * The statistics while the card panel is open (I-37 requirement 6.1). From
 * 1280 px up, Tailwind's `xl`, there is room for both. Under it the panel takes
 * their place: a fourth column would leave the deck about 160 px at 1024. CSS
 * reads the panel's own mark (`CardPanelSlot`), so the page is not drawn again.
 */
export const STATS_BESIDE_CARD_PANEL_CLASS =
  "lg:max-xl:group-has-[[data-card-panel]]/panels:hidden";

/**
 * Lays the panels out: a column on a phone, over its toolbar;
 * {@link tabletPanelsClass} on a tablet; a row from `lg` up.
 */
export function panelsLayoutClass(beside: BesidePanel): string {
  return cn(
    "group/panels relative flex flex-1 overflow-hidden max-md:flex-col",
    tabletPanelsClass(beside)
  );
}
