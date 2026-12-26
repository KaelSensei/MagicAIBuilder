"use client";
/**
 * The builder title bar's "Delete deck" control: a button, the dialog that asks the player to
 * confirm, and the trip back to the library once the deck is gone.
 *
 * The delete is the deck store's `deleteDeck`, the action the library uses, behind the owner-only
 * `DELETE /api/decks/[id]` route. When the trash ships (I-01 slice 12), that action moves the deck
 * there and this control needs no change.
 */
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { TITLE_ACTION_CLASS } from "@/components/builder/builder-classes";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/components/ui/utils";
import { useToast } from "@/hooks/useToast";
import { useRouter } from "@/i18n/navigation";
import type { DeckDeletion } from "@/lib/deck/deck-deletion";
import { deckRequestFailureOf } from "@/lib/deck/deck-request-failure";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { logger } from "@/lib/logger";
import type { DeckDepartureControls } from "@/components/builder/useDeckDeparture";

/** Props of {@link DeleteDeckButton}. */
export interface DeleteDeckButtonProps {
  /** The deck open in the builder. */
  readonly deckId: string;
  /**
   * Tells the page it is leaving before the store drops the deck, and staying if the delete
   * fails, so the page never reports the deck it deleted as missing. Defaults to doing nothing.
   */
  readonly departure?: DeckDepartureControls;
}

/** The departure of a button used outside the builder page: nothing to tell. */
const NO_DEPARTURE: DeckDepartureControls = {
  leave: () => undefined,
  stay: () => undefined,
};

/**
 * Where the confirmation stands: not sent yet, on its way, refused because the session ended, or
 * refused or failed for any other reason.
 */
type DeleteStatus = "idle" | "deleting" | "signedOut" | "failed";

/** The dialog's status after a refused or failed delete, from what the deck store threw. */
function failedStatus(error: unknown): DeleteStatus {
  return deckRequestFailureOf(error) === "signed-out" ? "signedOut" : "failed";
}

/** The confirm button's catalogue key under `builder.deleteDeck`. */
type ConfirmLabel = "confirm" | "deleting" | "waitingForSave";

/**
 * What the confirm button says. A delete on its way says so; otherwise a save still on its way
 * holds the button back, so a delete never races a write the player made a moment before.
 */
function confirmLabel(status: DeleteStatus, isSaving: boolean): ConfirmLabel {
  if (status === "deleting") return "deleting";
  return isSaving ? "waitingForSave" : "confirm";
}

/**
 * Deletes the open deck after the player confirms, then opens the library and says the deck was
 * deleted. Renders nothing for the guest deck, or before the deck is in the store.
 *
 * A refused or failed delete keeps the dialog open with a message, the session-ended one for a
 * 401, and logs the raw error; the store leaves the deck and its undo history as they were. A deck
 * already deleted from another tab or device counts as deleted (`deleteOnServer`): the library
 * opens with an informational toast.
 */
export function DeleteDeckButton({
  deckId,
  departure = NO_DEPARTURE,
}: DeleteDeckButtonProps) {
  const t = useTranslations("builder.deleteDeck");
  const tCommon = useTranslations("common");
  const deckName = useDeckStore((state) => state.decks[deckId]?.name ?? null);
  const isSaving = useDeckStore((state) => state.isSyncing);
  const deleteDeck = useDeckStore((state) => state.deleteDeck);
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<DeleteStatus>("idle");

  // The guest deck lives in this browser only and has its own flow (`GuestDeckNotice`).
  if (deckId === GUEST_DECK_ID || deckName === null) return null;

  const openDialog = () => {
    // The library is where a confirmed delete lands; loading it now shortens the trip there.
    router.prefetch("/decks");
    setOpen(true);
  };

  const label = confirmLabel(status, isSaving);

  const close = () => {
    setOpen(false);
    setStatus("idle");
  };

  const confirm = async () => {
    setStatus("deleting");
    // The store drops the deck inside `deleteDeck`, before this function can navigate, so the
    // page must know it is leaving first.
    departure.leave();
    let deletion: DeckDeletion;
    try {
      deletion = await deleteDeck(deckId);
    } catch (error) {
      // The raw error is diagnostic text; the dialog says what the player can do (I-01).
      logger.error("Unexpected error", "deleteDeck", error);
      departure.stay();
      setStatus(failedStatus(error));
      return;
    }
    // Leave at once: the builder has no deck to show any more.
    router.push("/decks");
    announce(deletion);
  };

  /** Says the deck is gone: deleted now, or already deleted from another tab or device. */
  const announce = (deletion: DeckDeletion) => {
    if (deletion === "alreadyDeleted") {
      toast.info(tCommon("deckDelete.alreadyDeleted"));
      return;
    }
    toast.success(t("deleted", { name: deckName }));
  };

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-label={t("button")}
        title={t("button")}
        className={cn(TITLE_ACTION_CLASS, "hover:text-[var(--tone-danger)]")}
      >
        <Trash2 className="h-3 w-3" aria-hidden="true" />
        <span className="hidden sm:inline">{t("buttonLabel")}</span>
      </button>
      <ConfirmDialog
        open={open}
        title={t("title", { name: deckName })}
        confirmLabel={
          <>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t(label)}
          </>
        }
        busy={status === "deleting"}
        confirmDisabled={label !== "confirm"}
        failure={<DeleteFailureLine status={status} />}
        onConfirm={() => void confirm()}
        onClose={close}
      >
        <p>{t("description")}</p>
      </ConfirmDialog>
    </>
  );
}

/** Why the last delete was refused or failed, or nothing when it has not. */
function DeleteFailureLine({ status }: { readonly status: DeleteStatus }) {
  const t = useTranslations("builder.deleteDeck");
  const tCommon = useTranslations("common");
  if (status !== "signedOut" && status !== "failed") return null;
  return (
    <p role="alert" className="text-sm text-[var(--tone-danger)]">
      {/* A 401 reads as on the decks page: signing in again helps. */}
      {status === "signedOut" ? tCommon("deckDelete.signedOut") : t("failed")}
    </p>
  );
}
