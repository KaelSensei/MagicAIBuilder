"use client";
/**
 * The first deck checklist under the deck's cards: what a first deck still needs, each line with
 * the tool that completes it (I-39 functional requirements 5.1 to 5.3).
 *
 * Identity (`components/onboarding`), in a chunk of its own that `FirstBuildChecklistSlot` loads.
 * It gathers the facts and words them; `lib/onboarding/first-build` decides what is done. A press
 * on a line opens a tool and ticks nothing.
 *
 * It folds to its title, which keeps the count; on a phone it starts folded, as the cards need the
 * room. Hidden, it never comes back in this browser.
 *
 * @module onboarding/FirstBuildChecklist
 */
import { useId, useState, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { focusRingClassName } from "@/components/ui/focus";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useDeckLegality } from "@/hooks/useDeckLegality";
import { getCompanionDeckWarnings } from "@/lib/deck/companion";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import {
  reportDeckProblems,
  type LocalDeckProblems,
} from "@/lib/deck/legality-report";
import type { Deck } from "@/lib/deck/types";
import {
  deckLegalityState,
  firstBuildItems,
  type DeckSaveState,
  type FirstBuildItem,
} from "@/lib/onboarding/first-build";
import {
  rememberChecklistView,
  rememberedChecklistView,
  subscribeToFirstBuildMemory,
  wasHandDealt,
} from "@/lib/onboarding/first-build-memory";
import { isNarrowScreen } from "@/lib/ui/narrow-screen";
import { FirstBuildRow, type FirstBuildTools } from "./FirstBuildRow";

/** What the builder tells the checklist of its open deck, and the tools it lends it. */
export interface FirstBuildChecklistProps {
  readonly deck: Deck;
  /** What the browser finds wrong with the deck by itself, from its statistics. */
  readonly stats: LocalDeckProblems;
  /** Whether a change of the deck is still on its way to the server. */
  readonly isSaving: boolean;
  readonly tools: FirstBuildTools;
  /** Called once the checklist is gone, to give the focus a place. */
  readonly onHidden: () => void;
}

/** The checklist, or nothing once the player hid it. */
export function FirstBuildChecklist({
  onHidden,
  ...facts
}: FirstBuildChecklistProps) {
  const [isFoldedAtFirst] = useState(isNarrowScreen);
  const view =
    useSyncExternalStore(
      subscribeToFirstBuildMemory,
      rememberedChecklistView,
      () => "hidden" as const
    ) ?? (isFoldedAtFirst ? "folded" : "open");
  if (view === "hidden") return null;
  return (
    <ChecklistPanel
      {...facts}
      isOpen={view === "open"}
      onFold={(isOpen) => rememberChecklistView(isOpen ? "open" : "folded")}
      onHide={() => {
        rememberChecklistView("hidden");
        onHidden();
      }}
    />
  );
}

interface ChecklistPanelProps extends Omit<
  FirstBuildChecklistProps,
  "onHidden"
> {
  readonly isOpen: boolean;
  readonly onFold: (isOpen: boolean) => void;
  readonly onHide: () => void;
}

function ChecklistPanel({
  isOpen,
  onFold,
  onHide,
  tools,
  ...facts
}: ChecklistPanelProps) {
  const t = useTranslations("onboarding.firstBuild");
  const id = useId();
  const items = useFirstBuildItems(facts);
  const { status } = useSession();
  const Chevron = isOpen ? ChevronDown : ChevronUp;
  const done = items.filter((item) => item.done).length;
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="shrink-0 border-t border-[var(--line)] px-3 py-1 md:px-4"
    >
      <div className="flex items-center gap-2">
        <h2 id={`${id}-title`} className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={`${id}-list`}
            onClick={() => onFold(!isOpen)}
            className={cn(
              "flex min-h-8 w-full items-center gap-2 text-left",
              TOUCH_MIN_HEIGHT,
              focusRingClassName
            )}
          >
            <Chevron
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            />
            <span className="text-[0.8125rem] font-semibold text-[var(--text-primary)]">
              {t("title")}
            </span>{" "}
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              {t("progress", { done, total: items.length })}
            </span>
          </button>
        </h2>
        <button
          type="button"
          onClick={onHide}
          className={cn(
            "min-h-6 shrink-0 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]",
            TOUCH_MIN_HEIGHT,
            focusRingClassName
          )}
        >
          {t("hide")}
        </button>
      </div>
      <ul
        id={`${id}-list`}
        hidden={!isOpen}
        className="max-h-[40dvh] overflow-y-auto pb-1"
      >
        {items.map((item) => (
          <FirstBuildRow
            key={item.id}
            item={item}
            tools={tools}
            isSignedIn={status === "authenticated"}
          />
        ))}
      </ul>
    </section>
  );
}

/** The checklist's items, from the deck, its legality check, its save and the hands dealt. */
function useFirstBuildItems({
  deck,
  stats,
  isSaving,
}: Pick<
  FirstBuildChecklistProps,
  "deck" | "stats" | "isSaving"
>): readonly FirstBuildItem[] {
  const { check, heldNames } = useDeckLegality({ deck, isSaving });
  const handDrawn = useSyncExternalStore(
    subscribeToFirstBuildMemory,
    () => wasHandDealt(deck),
    () => false
  );
  return firstBuildItems({
    deck,
    legality: deckLegalityState({
      check,
      report: reportDeckProblems({ check, local: stats, heldNames }),
      companion: getCompanionDeckWarnings(deck),
    }),
    handDrawn,
    save: saveStateOf(deck, isSaving),
  });
}

/** Where the deck is kept: a guest's stays in the browser until an account claims it. */
function saveStateOf(deck: Deck, isSaving: boolean): DeckSaveState {
  if (isGuestDeckId(deck.id)) return "browser";
  return isSaving ? "saving" : "account";
}
