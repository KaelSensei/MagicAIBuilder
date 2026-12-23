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
 * On a phone the open fields, or the selection bar, take the place of the sort
 * and group buttons: the page's own bars leave the cards little height there.
 * The filter's chips stay beside the selection bar, so a player can filter the
 * deck, close the fields, then select among the cards left.
 *
 * @module deck/MainZoneToolbar
 */
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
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
import { cn } from "@/components/ui/utils";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import { isDeckFilterOn } from "@/lib/deck/deck-view-filter";
import type { DeckCard } from "@/lib/deck/types";
import type { DeckFilterBar, DeckFilterBarProps } from "./DeckFilterBar";
import type { MainSelectionBar } from "./MainSelectionBar";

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

/**
 * The main zone's toolbar with, once opened or while a filter is on, its filter
 * bar and, while the player selects, the selection bar. When a bar's code fails
 * to load, its place says so, with Try again.
 */
export function MainZoneToolbar({
  deckId,
  groupKeys,
  selection,
  shownCards,
  code = deckFilterBarCode,
  selectionCode = mainSelectionBarCode,
  ...bar
}: MainZoneToolbarProps) {
  const t = useTranslations("builder.deckFilter");
  const [isOpen, setIsOpen] = useState(false);
  const barId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const selecting = useSelectionBar(selection, selectionCode);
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
      <div
        className={cn((hasFieldsOpen || selecting.isShown) && "max-sm:hidden")}
      >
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
            <SelectSeveralButton selecting={selecting} />
          )}
          <FoldAllGroupsButton deckId={deckId} groupKeys={groupKeys} />
        </SortGroupToolbar>
      </div>
      <div id={barId}>
        {isShown && (
          <OnDemandBar
            code={filterBar}
            onRetry={() => void code.load()}
            bar={{
              ...bar,
              isOpen,
              closeButton: <CloseFilterButton ref={closeRef} onClick={close} />,
              onControlGone: focusVisibleButton,
            }}
          />
        )}
      </div>
      <MainSelectionBarSlot selecting={selecting} cards={shownCards} />
    </>
  );
}
