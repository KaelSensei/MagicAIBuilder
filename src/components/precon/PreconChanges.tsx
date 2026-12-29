"use client";
/**
 * What the player changed in their copy of a precon (I-17 requirements 2.1 to
 * 2.3): they choose the deck, and I-07's comparison shows it beside the sealed
 * list.
 *
 * A deck keeps no trace of the precon it was opened from, so the page never
 * guesses which one is the copy: a guest has one deck, a signed-in player
 * chooses.
 *
 * @module precon/PreconChanges
 */
import type { ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useGuestDeckName } from "@/hooks/useGuestDeckName";
import { useOtherDecks } from "@/hooks/useOtherDecks";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type { PreconDeckRow } from "@/lib/precon/precon-deck";
import { PreconChangesForm } from "./PreconChangesForm";

interface PreconChangesProps {
  /** The section's address on the page. */
  readonly id: string;
  /** The sealed list, the commander included. */
  readonly sealed: readonly PreconDeckRow[];
  /** Whether every card of the list was read; a short list would show false changes. */
  readonly isWhole: boolean;
}

/** The section, at the end of the precon's page. */
export function PreconChanges({ id, sealed, isWhole }: PreconChangesProps) {
  const t = useTranslations("precon.changes");
  const titleId = `${id}-title`;
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="mt-6 scroll-mt-20 border-t border-[var(--line)] pt-8"
    >
      <h2
        id={titleId}
        className="text-lg font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      {isWhole ? (
        <>
          <p className="mt-1 max-w-prose text-sm text-[var(--text-secondary)]">
            {t("intro")}
          </p>
          <PlayerDecks sealed={sealed} />
        </>
      ) : (
        <Note>{t("sealedUnread")}</Note>
      )}
    </section>
  );
}

function Note({ children }: { readonly children: ReactNode }) {
  return (
    <p className="mt-3 text-sm text-[var(--text-secondary)]">{children}</p>
  );
}

/** The player has no deck yet: how to get one from this precon, above. */
function NoDeckToCompare() {
  const t = useTranslations("precon.changes");
  return (
    <EmptyState className="mt-3" help="getting-started">
      {t("none")}
    </EmptyState>
  );
}

/** The decks to choose from: the account's, or the one this browser keeps. */
function PlayerDecks({ sealed }: Pick<PreconChangesProps, "sealed">) {
  const { status } = useSession();
  switch (status) {
    case "loading":
      return <div aria-busy="true" className="mt-4 min-h-24" />;
    case "authenticated":
      return <AccountDecks sealed={sealed} />;
    case "unauthenticated":
      return <GuestDeck sealed={sealed} />;
    default: {
      const unhandled: never = status;
      return unhandled;
    }
  }
}

function GuestDeck({ sealed }: Pick<PreconChangesProps, "sealed">) {
  const name = useGuestDeckName();
  if (name === null) return <NoDeckToCompare />;
  return (
    <PreconChangesForm decks={[{ id: GUEST_DECK_ID, name }]} sealed={sealed} />
  );
}

function AccountDecks({ sealed }: Pick<PreconChangesProps, "sealed">) {
  const t = useTranslations("precon.changes");
  const { decks, missingCount, isLoading, isError, retry } =
    useOtherDecks(null);
  if (isLoading) return <div aria-busy="true" className="mt-4 min-h-24" />;
  if (isError) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <ErrorLine className="text-sm">{t("listFailed")}</ErrorLine>
        <Button variant="secondary" onClick={retry}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  return (
    <>
      {decks.length === 0 ? (
        <NoDeckToCompare />
      ) : (
        <PreconChangesForm decks={decks} sealed={sealed} />
      )}
      {missingCount > 0 && (
        <Note>{t("listShort", { count: missingCount })}</Note>
      )}
    </>
  );
}
