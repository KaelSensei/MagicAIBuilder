/**
 * What a tablet's loading skeleton draws under the two panels: the bar that
 * picks the pair (`BuilderPanelPairBar`) and the deck's summary bar, empty and
 * as tall as on a touch screen, so that the panels end where the deck's will.
 *
 * @module components/builder/PanelBarsSkeleton
 */

/** The title bar's height on a tablet, where it is known: 44 px targets, or a mouse's. */
export const TABLET_TITLE_BAR_CLASS =
  "md:max-lg:h-[49px] md:max-lg:[@media(pointer:coarse)]:h-[61px]";

/** The two bars, across both columns of `tabletPanelsClass`; nothing at other widths. */
export function PanelBarsSkeleton() {
  return (
    <div className="col-span-2 hidden md:max-lg:block">
      <div className="h-[55px] border-t border-[var(--line)]" />
      <div className="h-[45px] border-t border-[var(--line)]" />
    </div>
  );
}
