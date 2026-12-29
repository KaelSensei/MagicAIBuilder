"use client";
/**
 * What follows a press on a deck's copy button, below it: the choice of printings for a player with
 * a printing rule, or why there is no copy (I-08, I-57 slice 8).
 *
 * Deck building (ui), for the public deck page and the share page.
 *
 * @module deck/ForkFollowUp
 */
import type { DeckForkState } from "@/hooks/useDeckFork";
import { ForkRefusalNotice } from "./DeckActionRefusal";
import { ForkPrintingsSlot } from "./ForkPrintingsSlot";

interface ForkFollowUpProps {
  readonly deckId: string;
  /** The build being read; left out for the main build. */
  readonly buildSlug?: string;
  readonly state: DeckForkState;
  /** The player closed the choice without a copy. */
  readonly onStopChoosing: () => void;
  /** For the refusal. */
  readonly className?: string;
}

/** Nothing while the button's own label says it all. */
export function ForkFollowUp({
  deckId,
  buildSlug,
  state,
  onStopChoosing,
  className,
}: ForkFollowUpProps) {
  switch (state.status) {
    case "refused":
      return <ForkRefusalNotice reason={state.reason} className={className} />;
    case "choosing":
      return (
        <ForkPrintingsSlot
          deckId={deckId}
          buildSlug={buildSlug}
          onClose={onStopChoosing}
        />
      );
    case "idle":
    case "checking":
    case "copying":
    case "copied":
      return null;
    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}
