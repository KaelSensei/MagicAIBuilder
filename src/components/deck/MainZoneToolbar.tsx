"use client";
/**
 * The toolbar of the editor's main zone: sort, group, fold, the button that
 * opens the in-deck filter (I-37 slice 6), and the one that starts selecting
 * several cards (slice 9).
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
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { DeckDisplaySheetSlot } from "@/components/deck/DeckDisplaySheetSlot";
import { FoldAllGroupsButton } from "@/components/deck/FoldAllGroupsButton";
import {
  mainSelectionBarCode,
  MainSelectionBarSlot,
  SelectSeveralButton,
  useSelectionBar,
} from "@/components/deck/MainSelectionBarSlot";
import { OnDemandBar } from "@/components/deck/OnDemandBar";
import { SortGroupToolbar } from "@/components/deck/SortGroupToolbar";
import { ToolbarToggle } from "@/components/deck/ToolbarToggle";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import { isDeckFilterOn } from "@/lib/deck/deck-view-filter";
import type { DeckCard } from "@/lib/deck/types";
import type { DeckDisplaySheetProps, SheetToggle } from "./DeckDisplaySheet";
import type { DeckFilterBar, DeckFilterBarProps } from "./DeckFilterBar";
import type { MainSelectionBar } from "./MainSelectionBar";

/** The filter bar's code, in a chunk of its own. */
export const deckFilterBarCode = onDemandPart("DeckFilterBar", () =>
  import("./DeckFilterBar").then((module) => module.DeckFilterBar)
);

/** The phone's sheet of the toolbar's controls, and the button that opens it. */
interface DisplaySheetState {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly buttonRef: RefObject<HTMLButtonElement | null>;
}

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
  /** The rows the filter keeps, which the selection can hold. */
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

interface ToolbarSheetProps extends DeckDisplaySheetProps {
  readonly isOpen: boolean;
}

/** The phone's sheet, which closes before "Find a card" or "Select several" acts. */
function ToolbarSheet({ isOpen, find, select, ...sheet }: ToolbarSheetProps) {
  /** The sheet's focus trap would hold the focus that the opened bar takes. */
  const closingFirst = (toggle: SheetToggle | undefined) =>
    toggle && {
      isOn: toggle.isOn,
      onPress: () => {
        flushSync(sheet.onClose);
        toggle.onPress();
      },
    };
  return (
    <DeckDisplaySheetSlot
      {...sheet}
      open={isOpen}
      find={closingFirst(find)}
      select={closingFirst(select)}
    />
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
  cards: readonly DeckCard[]
): boolean {
  return isOffered && (cards.length > 0 || isOn);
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
 * The main zone's toolbar with, once opened or while a filter is on, its filter
 * bar and, while the player selects, the selection bar. When a bar's code fails
 * to load, its place says so, with Try again.
 */
export function MainZoneToolbar({
  deckId,
  display,
  groupKeys,
  selection,
  shownCards,
  code = deckFilterBarCode,
  selectionCode = mainSelectionBarCode,
  ...bar
}: MainZoneToolbarProps) {
  const t = useTranslations("builder.deckFilter");
  const barId = useId();
  const filtering = useFilterBar(code, isDeckFilterOn(bar.filter));
  const { isOpen, isShown, toggle, toggleRef, closeRef } = filtering;
  const selecting = useSelectionBar(
    selection,
    selectionCode,
    display.buttonRef
  );
  const canFind = bar.cards.length > 0 || isShown;
  const canSelect = isSelectingOffered(selection, bar.cards);
  const close = () => {
    toggle();
    focusLastShown([display.buttonRef, toggleRef]);
  };

  return (
    <>
      <div className="max-sm:hidden">
        <SortGroupToolbar>
          {canFind && (
            <ToolbarToggle
              ref={toggleRef}
              icon={Search}
              label={t("toggle")}
              isOn={isOpen}
              aria-expanded={isOpen}
              aria-controls={barId}
              onClick={toggle}
            />
          )}
          {canSelect && <SelectSeveralButton selecting={selecting} />}
          <FoldAllGroupsButton deckId={deckId} groupKeys={groupKeys} />
        </SortGroupToolbar>
      </div>
      <ToolbarSheet
        isOpen={display.isOpen}
        onClose={display.onClose}
        deckId={deckId}
        groupKeys={groupKeys}
        find={canFind ? { isOn: isOpen, onPress: toggle } : undefined}
        select={
          canSelect
            ? { isOn: selection.isOn, onPress: selecting.toggle }
            : undefined
        }
      />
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
      <MainSelectionBarSlot selecting={selecting} cards={shownCards} />
    </>
  );
}
