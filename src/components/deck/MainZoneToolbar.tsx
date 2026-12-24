"use client";
/**
 * The toolbar of the editor's main zone: sort, group, fold, the button that
 * opens the in-deck filter (I-37 slice 6), and the one that starts selecting
 * several cards (slice 9). The Sideboard and Considering have the filter alone:
 * the toolbar stays on the page from zone to zone, and its filter with it.
 *
 * Deck building (ui). The filter's fields and the selection bar each arrive in a
 * chunk of their own, once the page is idle or at the first press, so the
 * builder's first load holds the buttons only (`perf-budgets.json`, I-71 slice
 * 7).
 *
 * On a phone the bar itself never shows: its controls are in the sheet that the
 * button beside the zone tabs opens (I-117), so that the cards keep the height.
 * The filter's chips stay beside the selection bar, so a player can filter the
 * deck, close the fields, then select among the cards left.
 *
 * @module deck/MainZoneToolbar
 */
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import {
  mainSelectionBarCode,
  MainSelectionBarSlot,
  useSelectionBar,
} from "@/components/deck/MainSelectionBarSlot";
import { OnDemandBar } from "@/components/deck/OnDemandBar";
import {
  MainZoneControls,
  SideZoneControls,
  type DisplaySheetState,
} from "@/components/deck/ZoneControls";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import { isDeckFilterOn } from "@/lib/deck/deck-view-filter";
import type { DeckCard } from "@/lib/deck/types";
import type { DeckFilterBar, DeckFilterBarProps } from "./DeckFilterBar";
import type { MainSelectionBar } from "./MainSelectionBar";

/** The filter bar's code, in a chunk of its own. */
export const deckFilterBarCode = onDemandPart("DeckFilterBar", () =>
  import("./DeckFilterBar").then((module) => module.DeckFilterBar)
);

interface MainZoneToolbarProps extends Omit<
  DeckFilterBarProps,
  "isOpen" | "closeButton" | "onControlGone"
> {
  readonly deckId: string;
  readonly display: DisplaySheetState;
  /** The keys of the groups the player can fold. */
  readonly groupKeys: readonly string[];
  /** The main deck's selection of several cards. */
  readonly selection: MainDeckSelection;
  /** Whether the zone on screen holds a card, whatever the filter hides. */
  readonly hasCards: boolean;
  /** The main deck's rows the filter keeps, which the selection can hold. */
  readonly shownCards: readonly DeckCard[];
  /** The filter bar's code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof DeckFilterBar>;
  /** The selection bar's code, in the same way. */
  readonly selectionCode?: OnDemandPart<typeof MainSelectionBar>;
}

/** Closes the filter's fields on a phone, where they hide the toolbar. */
function CloseFilterButton(
  button: Readonly<Pick<ComponentProps<"button">, "ref" | "onClick">>
) {
  const t = useTranslations("builder.deckFilter");
  return (
    <button
      {...button}
      type="button"
      aria-label={t("close")}
      title={t("close")}
      className="flex min-h-8 min-w-8 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] sm:hidden [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/** Focuses the last of the buttons that shows: a hidden button takes no focus. */
function focusLastShown(
  buttons: readonly RefObject<HTMLButtonElement | null>[]
): void {
  for (const button of buttons) button.current?.focus();
}

/** Whether the view has a selection, and the deck a card to start it with. */
function isSelectingOffered(
  { isOffered, isOn }: MainDeckSelection,
  hasCards: boolean
): boolean {
  return isOffered && (hasCards || isOn);
}

/** The filter bar: its code, whether its fields are open, and its buttons. */
function useFilterBar(
  code: OnDemandPart<typeof DeckFilterBar>,
  isFilterOn: boolean
) {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Closed, the bar still says that a filter hides cards, and removes it.
  const isShown = isOpen || isFilterOn;
  const state = useOnDemandPart(code, isShown);
  useWarmUpWhenIdle(code);
  return {
    isOpen,
    isShown,
    state,
    toggleRef,
    closeRef,
    // At once: iOS opens the keyboard only from the press itself.
    toggle: () => flushSync(() => setIsOpen(!isOpen)),
  };
}

/**
 * The open zone's toolbar with, once opened or while a filter is on, the filter
 * bar and, while the player selects in the main deck, the selection bar. When a
 * bar's code fails to load, its place says so, with Try again.
 */
export function MainZoneToolbar({
  deckId,
  display,
  groupKeys,
  selection,
  hasCards,
  shownCards,
  code = deckFilterBarCode,
  selectionCode = mainSelectionBarCode,
  ...bar
}: MainZoneToolbarProps) {
  const barId = useId();
  const filtering = useFilterBar(code, isDeckFilterOn(bar.filter));
  const { isOpen, isShown, toggle, toggleRef, closeRef } = filtering;
  const selecting = useSelectionBar(
    selection,
    selectionCode,
    display.buttonRef
  );
  const isMain = bar.zone === "main";
  const find =
    hasCards || isShown
      ? {
          ref: toggleRef,
          isOn: isOpen,
          "aria-controls": barId,
          onClick: toggle,
        }
      : undefined;
  const close = () => {
    toggle();
    focusLastShown([display.buttonRef, toggleRef]);
  };

  return (
    <>
      {isMain && (
        <MainZoneControls
          deckId={deckId}
          display={display}
          groupKeys={groupKeys}
          find={find}
          selecting={
            isSelectingOffered(selection, hasCards) ? selecting : undefined
          }
        />
      )}
      {!isMain && find && <SideZoneControls {...find} />}
      <div id={barId}>
        {isShown && (
          <OnDemandBar
            code={filtering.state}
            onRetry={() => void code.load()}
            bar={{
              ...bar,
              isOpen,
              closeButton: <CloseFilterButton ref={closeRef} onClick={close} />,
              onControlGone: () =>
                focusLastShown([
                  display.buttonRef,
                  selecting.selectAllRef,
                  closeRef,
                  toggleRef,
                ]),
            }}
          />
        )}
      </div>
      {isMain && (
        <MainSelectionBarSlot selecting={selecting} cards={shownCards} />
      )}
    </>
  );
}
