"use client";

/**
 * Import from a page without a deck: the header's "Import" outside the builder.
 *
 * Shell (`components/layout`). `useOpenImport` lives apart from `HeaderDeckActions` so a page that
 * shares the header's deck-action state can open the same import without loading the import
 * dialog, which only the header hosts (see `HeaderDeckActions`). The deck that receives the list
 * is created by `useNewImportDeck` once the player confirms: created on the press, it was left
 * behind empty by each import that was cancelled.
 *
 * @module layout/use-import-into-new-deck
 */

import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { NewImportDeck } from "@/components/deck/deck-import";
import type { HeaderDeckActionsUiState } from "@/components/layout/header-deck-actions-state";
import {
  DECK_CREATE_FAILURE_MESSAGES,
  useDeckCreateFailureReport,
} from "@/hooks/useDeckFailureReport";
import { useToastStore } from "@/hooks/useToast";
import type { DeckFormat } from "@/lib/deck/formats";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";

/** The deck a guest keeps in this browser, which takes the list instead of a new deck. */
function useOpenGuestDeckId(): string | null {
  return useDeckStore((s) =>
    s.activeDeckId && isGuestDeckId(s.activeDeckId) ? s.activeDeckId : null
  );
}

/**
 * Opens the import dialog from a page without a deck.
 *
 * A visitor who is not signed in, and keeps no guest deck, is asked to sign in instead: told once
 * the list is pasted, they would lose it to the sign-in page.
 *
 * @param onUiStateChange - the setter of the header's shared deck-action state
 * @param options.signedOut - nobody is signed in; a page reserved to accounts leaves it out
 * @returns the action to run on a press
 */
export function useOpenImport(
  onUiStateChange: Dispatch<SetStateAction<HeaderDeckActionsUiState>>,
  { signedOut = false }: { readonly signedOut?: boolean } = {}
): () => Promise<void> {
  const t = useTranslations("common");
  const guestDeckId = useOpenGuestDeckId();
  const setActiveDeck = useDeckStore((s) => s.setActiveDeck);
  const addToast = useToastStore((s) => s.add);

  return useCallback(async () => {
    if (guestDeckId !== null) await setActiveDeck(guestDeckId);
    else if (signedOut) {
      addToast("error", t(DECK_CREATE_FAILURE_MESSAGES["signed-out"]));
      return;
    }
    onUiStateChange((s) => ({ ...s, importOpen: true }));
  }, [addToast, guestDeckId, onUiStateChange, setActiveDeck, signedOut, t]);
}

/**
 * The deck a confirmed import creates, named after today's date. On a failure the player gets a
 * toast and the dialog keeps the list, so the import can be confirmed again.
 *
 * @param importFormat - the format chosen on the page; Commander when left out
 * @returns `newDeck` for the import dialog, undefined once created (the list then goes to that
 *   deck, open by then) or when a guest's own deck takes the list; and `forget`, to call as the
 *   dialog closes, so the next import creates its own deck
 */
export function useNewImportDeck(importFormat: DeckFormat = "commander"): {
  readonly newDeck: NewImportDeck | undefined;
  readonly forget: () => void;
} {
  const t = useTranslations("common");
  const dates = useFormatter();
  const createDeck = useDeckStore((s) => s.createDeck);
  const setActiveDeck = useDeckStore((s) => s.setActiveDeck);
  const reportFailure = useDeckCreateFailureReport();
  const guestDeckId = useOpenGuestDeckId();
  const [created, setCreated] = useState(false);

  const create = useCallback(
    async (format: DeckFormat) => {
      try {
        const id = await createDeck(
          t("nav.importedDeck", { date: dates.dateTime(new Date()) }),
          { format }
        );
        await setActiveDeck(id);
        setCreated(true);
        return true;
      } catch (error) {
        reportFailure("HeaderDeckActions.importIntoNewDeck", error);
        return false;
      }
    },
    [createDeck, dates, reportFailure, setActiveDeck, t]
  );

  const openDeckTakesIt = created || guestDeckId !== null;
  const newDeck = useMemo(
    () => (openDeckTakesIt ? undefined : { format: importFormat, create }),
    [create, importFormat, openDeckTakesIt]
  );
  const forget = useCallback(() => setCreated(false), []);
  return { newDeck, forget };
}
