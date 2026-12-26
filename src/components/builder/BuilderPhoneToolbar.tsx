"use client";
/**
 * The builder's bar under a phone's thumb (I-37 requirement 11.1): Search,
 * Quick add, Layout, Undo and More. A tablet has `BuilderPanelPairBar` in its
 * place.
 *
 * The deck is the home view. While the search or the statistics hide it, there
 * is nothing to lay out, and Layout's place holds Deck, the way back: one press,
 * always at the same spot.
 *
 * @module components/builder/BuilderPhoneToolbar
 */
import {
  Ellipsis,
  LayoutGrid,
  Plus,
  Search,
  Settings2,
  Undo2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { PanelBarButton } from "@/components/builder/PanelBarButton";
import type { BuilderMobilePanel } from "@/components/builder/panel-layout";
import { DECK_DISPLAY_CHOICE_ID } from "@/components/deck/DeckDisplaySheetSlot";
import { useDeckStore } from "@/lib/deck/store";

/** Props of {@link BuilderPhoneToolbar}. */
export interface BuilderPhoneToolbarProps {
  /** The one panel on screen below `md`. */
  readonly activePanel: BuilderMobilePanel;
  readonly onShowPanel: (panel: BuilderMobilePanel) => void;
  readonly onQuickAdd: () => void;
  /** Opens the deck's display sheet. */
  readonly onLayout: () => void;
  readonly onMore: () => void;
  /** Layout's button, which takes the focus back from what the sheet opened. */
  readonly layoutButtonRef: RefObject<HTMLButtonElement | null>;
  readonly moreButtonRef: RefObject<HTMLButtonElement | null>;
}

/**
 * The bar, on a line of its own under the panel, so it covers nothing.
 *
 * It pads by no safe-area inset (I-40 requirement 2.1): the body's padding keeps
 * the sides clear, and the deck summary bar under it is the one at the screen's
 * edge. The toasts rise above a page that marks its bar with
 * `data-phone-toolbar` (`ui/Toast`), so that Undo can be pressed again.
 */
export function BuilderPhoneToolbar({
  activePanel,
  onShowPanel,
  onQuickAdd,
  onLayout,
  onMore,
  layoutButtonRef,
  moreButtonRef,
}: BuilderPhoneToolbarProps) {
  const t = useTranslations("builder.phoneToolbar");
  const tSearch = useTranslations("search.quickAdd");
  const isDeckShown = activePanel === "deck";
  const isSearchShown = activePanel === "search";
  return (
    <fieldset
      aria-label={t("label")}
      data-phone-toolbar=""
      className="relative z-30 flex min-w-0 shrink-0 border-t border-[var(--line)] bg-[var(--surface)]/95 md:hidden"
    >
      <PanelBarButton
        active={isSearchShown}
        icons={[Search]}
        label={t("search")}
        onPress={() => onShowPanel(isSearchShown ? "deck" : "search")}
      />
      <PanelBarButton
        icons={[Plus]}
        label={tSearch("open")}
        aria-haspopup="dialog"
        onPress={onQuickAdd}
      />
      {/* One element for both, so that the way back keeps the focus. From `sm`
          up the deck's own bars hold what Layout opens. */}
      <PanelBarButton
        ref={layoutButtonRef}
        icons={[isDeckShown ? Settings2 : LayoutGrid]}
        label={t(isDeckShown ? "layout" : "deck")}
        aria-haspopup={isDeckShown ? "dialog" : undefined}
        aria-describedby={isDeckShown ? DECK_DISPLAY_CHOICE_ID : undefined}
        onPress={isDeckShown ? onLayout : () => onShowPanel("deck")}
        className={isDeckShown ? "sm:hidden" : undefined}
      />
      <UndoButton />
      <PanelBarButton
        ref={moreButtonRef}
        icons={[Ellipsis]}
        label={t("more")}
        aria-haspopup="dialog"
        onPress={onMore}
      />
      <output className="sr-only">
        {t("onScreen", { panel: activePanel })}
      </output>
    </fieldset>
  );
}

/**
 * Undoes the last change of a deck, as Ctrl+Z does. With nothing to undo it
 * stays in the tab order and says so: `disabled` would drop the focus of a
 * player who has just undone their last change.
 */
function UndoButton() {
  const t = useTranslations("builder.phoneToolbar");
  const tSearch = useTranslations("search.quickAdd.commandUnavailable");
  const canUndo = useDeckStore((s) => s.undoStack.length > 0);
  const undo = useDeckStore((s) => s.undo);
  return (
    <PanelBarButton
      icons={[Undo2]}
      label={t("undo")}
      aria-disabled={!canUndo}
      title={canUndo ? undefined : tSearch("nothingToUndo")}
      onPress={() => {
        if (canUndo) void undo();
      }}
      className={canUndo ? undefined : "opacity-50"}
    />
  );
}
