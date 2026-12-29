"use client";
/**
 * Copying someone else's deck, as the public deck page and the share page do
 * it: the copy opens in the builder, or the page learns why there is none
 * (I-08).
 *
 * The server alone knows whether a deck may be copied, so its refusal is kept
 * as a reason the page words (`ForkRefusalNotice`). A refusal the reader can
 * understand is not an error of ours, so only the others are logged.
 *
 * A player who saved a printing rule first chooses the printings of their copy, in
 * `ForkPrintingsSlot`, which makes it (I-57 requirement 3.3). Nobody else sees a step more (D-46).
 *
 * @module hooks/useDeckFork
 */
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { forkPublicDeck } from "@/lib/db/deck-api";
import {
  forkFailureOf,
  type ForkFailure,
} from "@/lib/deck/deck-request-failure";
import { logger } from "@/lib/logger";
import { hasSavedPrintingRule } from "@/lib/printing/has-saved-rule";

/**
 * Where the copy stands. `checking` asks whether the player has a printing rule, `choosing` lasts
 * while they choose the printings, and `copied` until the builder replaces the page.
 */
export type DeckForkState =
  | { readonly status: "idle" | "checking" | "choosing" | "copying" | "copied" }
  | { readonly status: "refused"; readonly reason: ForkFailure };

/** The copy's state, and the action of the button that asks for it. */
export interface DeckFork {
  readonly state: DeckForkState;
  /** Copies the deck, or records why not. Never rejects. */
  readonly fork: () => Promise<void>;
  /** Ends `choosing`, without a copy. */
  readonly stopChoosing: () => void;
}

/** What the page knows before it asks the server. */
export interface DeckForkOptions {
  /**
   * The page read the session and there is none, so the answer is known and
   * nothing is sent. Left out by the share page, which is cached for every
   * link holder and learns it from the server's 401.
   */
  readonly isSignedOut?: boolean;
  /** The build being read, which is the one copied (I-55 9.5); left out for the main build. */
  readonly buildSlug?: string;
}

/**
 * Copies a public deck into the reader's own private decks and opens the copy
 * in the builder, in the reader's language.
 *
 * @param deckId - the deck to copy
 * @param options - what the page already knows about its reader
 */
export function useDeckFork(
  deckId: string,
  { isSignedOut = false, buildSlug }: DeckForkOptions = {}
): DeckFork {
  const router = useRouter();
  const [state, setState] = useState<DeckForkState>({ status: "idle" });

  const fork = async (): Promise<void> => {
    if (isSignedOut) {
      setState({ status: "refused", reason: "signed-out" });
      return;
    }
    if (state.status === "checking") return;
    setState({ status: "checking" });
    if (await hasSavedPrintingRule()) {
      setState({ status: "choosing" });
      return;
    }
    setState({ status: "copying" });
    try {
      const copy = await forkPublicDeck(deckId, "source", buildSlug);
      setState({ status: "copied" });
      router.push(`/builder/${copy.id}`);
    } catch (error) {
      const reason = forkFailureOf(error);
      if (reason === "failed")
        logger.error("Fork failed", "useDeckFork", error);
      setState({ status: "refused", reason });
    }
  };

  return { state, fork, stopChoosing: () => setState({ status: "idle" }) };
}
