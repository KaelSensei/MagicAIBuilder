"use client";
/**
 * Lazy entry to the main deck's selection bar (I-71 slice 7), and the button
 * that opens it.
 *
 * Deck building (ui). `MainZoneToolbar` renders both. The bar's code arrives in
 * a chunk of its own, once the page is idle or when the player starts
 * selecting, and stays out of the builder's first load (`perf-budgets.json`).
 *
 * @module deck/MainSelectionBarSlot
 */
import { CheckSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import { OnDemandBar } from "@/components/deck/OnDemandBar";
import { ToolbarToggle } from "@/components/deck/ToolbarToggle";
import type { MainDeckSelection } from "@/hooks/useMainDeckSelection";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { MainSelectionBar } from "./MainSelectionBar";

/** The selection bar's code, in a chunk of its own. */
export const mainSelectionBarCode = onDemandPart("MainSelectionBar", () =>
  import("./MainSelectionBar").then((module) => module.MainSelectionBar)
);

/**
 * The selection bar's code, wanted while the player selects, and the focus,
 * which moves with the selection: to the bar's first control on the way in,
 * back to the toolbar's button on the way out. Each of the two may be hidden
 * while the other shows.
 */
export function useSelectionBar(
  selection: MainDeckSelection,
  part: OnDemandPart<typeof MainSelectionBar>
) {
  const code = useOnDemandPart(part, selection.isOn);
  useWarmUpWhenIdle(part);
  const isShown = selection.isOn && code.status === "ready";
  const toggleRef = useRef<HTMLButtonElement>(null);
  const selectAllRef = useRef<HTMLButtonElement>(null);
  // A bar that comes after the press hides the button that waited for it.
  useLayoutEffect(() => {
    if (isShown && document.activeElement === toggleRef.current) {
      selectAllRef.current?.focus();
    }
  }, [isShown]);
  return {
    selection,
    code,
    isShown,
    toggleRef,
    selectAllRef,
    retry: () => void part.load(),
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

interface SelectingProps {
  readonly selecting: ReturnType<typeof useSelectionBar>;
}

/** Starts selecting several cards, and stops. */
export function SelectSeveralButton({
  selecting: { selection, toggleRef, start, stop },
}: SelectingProps) {
  const t = useTranslations("builder.selection");
  return (
    <ToolbarToggle
      ref={toggleRef}
      icon={CheckSquare}
      label={t("toggle")}
      isOn={selection.isOn}
      aria-pressed={selection.isOn}
      onClick={selection.isOn ? stop : start}
    />
  );
}

interface MainSelectionBarSlotProps extends SelectingProps {
  readonly cards: ComponentProps<typeof MainSelectionBar>["cards"];
}

/** The bar while the player selects; when its code fails to load, Try again. */
export function MainSelectionBarSlot({
  selecting: { selection, code, retry, stop, selectAllRef },
  cards,
}: MainSelectionBarSlotProps) {
  if (!selection.isOn) return null;
  return (
    <OnDemandBar
      code={code}
      onRetry={retry}
      bar={{ selection, cards, onDone: stop, selectAllRef }}
    />
  );
}
