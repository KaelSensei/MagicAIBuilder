"use client";
/**
 * The toolbar of the editor's main zone: sort, group, fold, the button that
 * opens the in-deck filter (I-37 slice 6), and the one that starts selecting
 * several cards (slice 9).
 *
 * Deck building (ui). The filter's fields arrive in a chunk of their own, once
 * the page is idle or at the first press, so the builder's first load holds
 * the button only (`perf-budgets.json`, I-71 slice 7).
 *
 * On a phone the open fields, or the selection bar, take the place of the sort
 * and group buttons: the page's own bars leave the cards little height there.
 * The filter's chips stay beside the selection bar, so a player can filter the
 * deck, close the fields, then select among the cards left.
 *
 * @module deck/MainZoneToolbar
 */
import { CheckSquare, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import { FoldAllGroupsButton } from "@/components/deck/FoldAllGroupsButton";
import { MainSelectionBar } from "@/components/deck/MainSelectionBar";
import { SortGroupToolbar } from "@/components/deck/SortGroupToolbar";
import { ToolbarToggle } from "@/components/deck/ToolbarToggle";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import {
  onDemandPart,
  type OnDemandPart,
  type OnDemandState,
} from "@/lib/async/on-demand-part";
import { isDeckFilterOn } from "@/lib/deck/deck-view-filter";
import type { DeckCard } from "@/lib/deck/types";
import type { DeckFilterBar, DeckFilterBarProps } from "./DeckFilterBar";

/** The filter bar's code, in a chunk of its own. */
const deckFilterBarCode = onDemandPart("DeckFilterBar", () =>
  import("./DeckFilterBar").then((module) => module.DeckFilterBar)
);

interface MainZoneToolbarProps extends Omit<
  DeckFilterBarProps,
  "isOpen" | "closeButton" | "onControlGone"
> {
  readonly deckId: string;
  /** The keys of the groups the player can fold. */
  readonly groupKeys: readonly string[];
  /** The main deck's selection of several cards. */
  readonly selection: MainDeckSelection;
  /** The rows the filter keeps, which the selection can hold. */
  readonly shownCards: readonly DeckCard[];
  /** The filter bar's code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof DeckFilterBar>;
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

interface FilterBarPlaceProps extends DeckFilterBarProps {
  readonly code: OnDemandState<typeof DeckFilterBar>;
  readonly onRetry: () => void;
}

/** The filter bar once its code is here, or the way to ask for it again. */
function FilterBarPlace({ code, onRetry, ...bar }: FilterBarPlaceProps) {
  if (code.status === "ready") return <code.value {...bar} />;
  if (code.status !== "failed") return null;
  return (
    <div className="border-b border-[var(--line)] px-3 py-2">
      <OnDemandFailure onRetry={onRetry} />
    </div>
  );
}

/**
 * Moves the focus with the selection: to the bar's first control on the way
 * in, back to the toolbar's button on the way out. Each of the two may be
 * hidden while the other shows.
 */
function useSelectionFocus(selection: MainDeckSelection) {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const selectAllRef = useRef<HTMLButtonElement>(null);
  return {
    toggleRef,
    selectAllRef,
    start: () => {
      flushSync(selection.start);
      selectAllRef.current?.focus();
    },
    stop: () => {
      flushSync(selection.stop);
      toggleRef.current?.focus();
    },
  };
}

/**
 * The main zone's toolbar and, once opened or while a filter is on, its filter
 * bar. When the bar's code fails to load, its place says so, with Try again.
 */
export function MainZoneToolbar({
  deckId,
  groupKeys,
  selection,
  shownCards,
  code = deckFilterBarCode,
  ...bar
}: MainZoneToolbarProps) {
  const t = useTranslations("builder.deckFilter");
  const tSelection = useTranslations("builder.selection");
  const [isOpen, setIsOpen] = useState(false);
  const barId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const selecting = useSelectionFocus(selection);
  // Closed, the bar still says that a filter hides cards, and removes it.
  const isShown = isOpen || isDeckFilterOn(bar.filter);
  const filterBar = useOnDemandPart(code, isShown);
  useWarmUpWhenIdle(code);
  const hasFieldsOpen = isOpen && filterBar.status === "ready";

  // Only one of them shows on a phone, and a hidden button takes no focus.
  const focusVisibleButton = () => {
    selecting.selectAllRef.current?.focus();
    closeRef.current?.focus();
    toggleRef.current?.focus();
  };
  const close = () => {
    // The toolbar must be back on the page to take the focus.
    flushSync(() => setIsOpen(false));
    toggleRef.current?.focus();
  };

  return (
    <>
      <div className={cn((hasFieldsOpen || selection.isOn) && "max-sm:hidden")}>
        <SortGroupToolbar>
          {(bar.cards.length > 0 || isShown) && (
            <ToolbarToggle
              ref={toggleRef}
              icon={Search}
              label={t("toggle")}
              isOn={isOpen}
              aria-expanded={isOpen}
              aria-controls={barId}
              onClick={() => setIsOpen((open) => !open)}
            />
          )}
          {(bar.cards.length > 0 || selection.isOn) && (
            <ToolbarToggle
              ref={selecting.toggleRef}
              icon={CheckSquare}
              label={tSelection("toggle")}
              isOn={selection.isOn}
              aria-pressed={selection.isOn}
              onClick={selection.isOn ? selecting.stop : selecting.start}
            />
          )}
          <FoldAllGroupsButton deckId={deckId} groupKeys={groupKeys} />
        </SortGroupToolbar>
      </div>
      <div id={barId}>
        {isShown && (
          <FilterBarPlace
            {...bar}
            code={filterBar}
            onRetry={() => void code.load()}
            isOpen={isOpen}
            closeButton={<CloseFilterButton ref={closeRef} onClick={close} />}
            onControlGone={focusVisibleButton}
          />
        )}
      </div>
      {selection.isOn && (
        <MainSelectionBar
          selection={selection}
          cards={shownCards}
          onDone={selecting.stop}
          selectAllRef={selecting.selectAllRef}
        />
      )}
    </>
  );
}
