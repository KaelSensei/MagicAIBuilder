"use client";
/**
 * The toolbar of the editor's main zone: sort, group, fold, and the button
 * that opens the in-deck filter (I-37 slice 6).
 *
 * Deck building (ui). The filter's fields arrive in a chunk of their own, once
 * the page is idle or at the first press, so the builder's first load holds
 * the button only (`perf-budgets.json`, I-71 slice 7).
 *
 * On a phone the open fields take the place of the sort and group buttons: the
 * page's own bars leave the cards little height there.
 *
 * @module deck/MainZoneToolbar
 */
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FoldAllGroupsButton } from "@/components/deck/FoldAllGroupsButton";
import { SortGroupToolbar } from "@/components/deck/SortGroupToolbar";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import { isDeckFilterOn } from "@/lib/deck/deck-view-filter";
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
  /** The filter bar's code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof DeckFilterBar>;
}

/**
 * The main zone's toolbar and, once opened or while a filter is on, its filter
 * bar. When the bar's code fails to load, its place says so, with Try again.
 */
export function MainZoneToolbar({
  deckId,
  groupKeys,
  code = deckFilterBarCode,
  ...bar
}: MainZoneToolbarProps) {
  const t = useTranslations("builder.deckFilter");
  const [isOpen, setIsOpen] = useState(false);
  const barId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Closed, the bar still says that a filter hides cards, and removes it.
  const isShown = isOpen || isDeckFilterOn(bar.filter);
  const filterBar = useOnDemandPart(code, isShown);
  useWarmUpWhenIdle(code);
  const Bar = filterBar.status === "ready" ? filterBar.value : null;

  // Of the two buttons one is hidden, and a hidden button takes no focus.
  const focusVisibleButton = () => {
    closeRef.current?.focus();
    toggleRef.current?.focus();
  };
  const close = () => {
    // The toolbar must be back on the page to take the focus.
    flushSync(() => setIsOpen(false));
    toggleRef.current?.focus();
  };
  const closeButton = (
    <button
      ref={closeRef}
      type="button"
      aria-label={t("close")}
      title={t("close")}
      onClick={close}
      className="flex min-h-8 min-w-8 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] sm:hidden [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  return (
    <>
      <div className={cn(isOpen && Bar && "max-sm:hidden")}>
        <SortGroupToolbar>
          {(bar.cards.length > 0 || isShown) && (
            <button
              ref={toggleRef}
              type="button"
              aria-expanded={isOpen}
              aria-controls={barId}
              onClick={() => setIsOpen((open) => !open)}
              className={cn(
                "flex min-h-6 items-center gap-1 rounded px-2 text-xs transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11",
                isOpen
                  ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              )}
            >
              <Search className="h-3 w-3" aria-hidden="true" />
              {t("toggle")}
            </button>
          )}
          <FoldAllGroupsButton deckId={deckId} groupKeys={groupKeys} />
        </SortGroupToolbar>
      </div>
      <div id={barId}>
        {isShown && filterBar.status === "failed" && (
          <div className="border-b border-[var(--line)] px-3 py-2">
            <OnDemandFailure onRetry={() => void code.load()} />
          </div>
        )}
        {isShown && Bar && (
          <Bar
            {...bar}
            isOpen={isOpen}
            closeButton={closeButton}
            onControlGone={focusVisibleButton}
          />
        )}
      </div>
    </>
  );
}
