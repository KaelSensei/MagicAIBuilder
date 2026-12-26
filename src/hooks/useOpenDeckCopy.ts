"use client";
/**
 * Opens a deck copy on a press and leads to the builder: what a sample (I-39)
 * and a precon's own page (I-17) do alike.
 *
 * The caller says how to open the copy and in which words to tell the outcome;
 * where the cards go is `precon/open-working-copy.ts`.
 *
 * @module hooks/useOpenDeckCopy
 */
import { useRef, useState } from "react";
import { getSession, useSession } from "next-auth/react";
import { useShownDeckName } from "@/hooks/useShownDeckName";
import { useToastStore } from "@/hooks/useToast";
import { useRouter } from "@/i18n/navigation";
import type { OpenWorkingCopyOutcome } from "@/lib/precon/open-working-copy";

/** One copy to open. */
export interface DeckCopyOpening {
  /** Opens it, for an account or for a guest. Never rejects. */
  readonly run: (isSignedIn: boolean) => Promise<OpenWorkingCopyOutcome>;
  /** The outcomes, in the player's language. */
  readonly texts: {
    readonly opened: string;
    /** @param deck - the name of the guest deck set aside */
    readonly openedAside: (deck: string) => string;
    readonly notKept: string;
    readonly failed: string;
  };
}

/**
 * @returns the id of the copy being opened, or `null`, and the action. It leads
 *   to the builder and says so in a toast, which a screen reader announces; a
 *   failure is said the same way and changes nothing. A press while one opens
 *   is ignored. `open` answers whether the copy opened
 */
export function useOpenDeckCopy<Id extends string>() {
  const router = useRouter();
  const { status } = useSession();
  const shownName = useShownDeckName();
  const addToast = useToastStore((state) => state.add);
  const isOpening = useRef(false);
  const [openingId, setOpeningId] = useState<Id | null>(null);

  /** Whether the visitor has an account session. A press can come before it has answered. */
  async function isSignedIn(): Promise<boolean> {
    if (status !== "loading") return status === "authenticated";
    return (await getSession()) !== null;
  }

  async function openOnce({ run, texts }: DeckCopyOpening): Promise<boolean> {
    const outcome = await run(await isSignedIn());
    if (outcome.kind !== "opened") {
      addToast("error", texts[outcome.kind]);
      return false;
    }
    addToast(
      "success",
      outcome.setAside === null
        ? texts.opened
        : texts.openedAside(shownName(outcome.setAside))
    );
    router.push(`/builder/${outcome.deckId}`);
    return true;
  }

  async function open(id: Id, opening: DeckCopyOpening): Promise<boolean> {
    if (isOpening.current) return false;
    isOpening.current = true;
    setOpeningId(id);
    const opened = await openOnce(opening);
    // Once open, the page is on its way out: a press meanwhile must not make a second copy.
    if (!opened) {
      isOpening.current = false;
      setOpeningId(null);
    }
    return opened;
  }

  return { openingId, open };
}
