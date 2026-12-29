"use client";
/**
 * The buttons of the public deck page: what a reader can do with the deck, what
 * only its owner can, and the notice an owner reads once it is hidden.
 *
 * Community context (ui).
 *
 * @module profile/PublicDeckPageActions
 */
import { useTranslations } from "next-intl";
import { Pencil } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { HiddenNotice } from "@/components/community/HiddenNotice";
import { ReportButton } from "@/components/community/ReportButton";
import { SavePublicDeckButton } from "@/components/community/SavePublicDeckButton";
import { EmbedDeckButton } from "@/components/deck/EmbedDeckButton";
import { ViewerExportButton } from "@/components/deck/ViewerExportButton";
import { OfflineDeckButton } from "@/components/offline/OfflineDeckButton";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import type { ForkCredit } from "@/lib/deck/fork-credit";
import type { InspiredForks } from "@/lib/deck/inspired-forks";
import type { PublicDeck } from "@/lib/deck/public-deck";
import { useExportedDeck } from "@/hooks/useExportedDeck";
import { CopyPageLinkButton } from "./CopyPageLinkButton";
import { PublicDeckActions } from "./PublicDeckActions";

/** What the public deck page, and its buttons, are drawn from. */
export interface PublicDeckPageActionsProps {
  readonly deck: PublicDeck;
  /** Anonymous viewers see the aggregate but cannot rate. */
  readonly isSignedIn: boolean;
  /** The deck this one was copied from, as the page may credit it. */
  readonly forkCredit?: ForkCredit | null;
  /** The public decks forked from this one, read by the page. */
  readonly inspiredForks?: InspiredForks;
}

const QUIET_ACTION_CLASS = `flex items-center gap-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`;

/** What only the deck's owner may do: edit it, or save it for offline (I-19). */
function OwnerActions({ deck }: { readonly deck: PublicDeck }) {
  const t = useTranslations("deck");
  return (
    <>
      <Link
        href={`/builder/${deck.id}`}
        className={`${QUIET_ACTION_CLASS} ${TOUCH_MIN_WIDTH}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        {t("share.editDeck")}
      </Link>
      <OfflineDeckButton deck={deck} className={QUIET_ACTION_CLASS} />
    </>
  );
}

/** What a reader can do with the deck, after what its owner must know of it. */
export function PublicDeckPageActions({
  deck,
  isSignedIn,
  forkCredit,
  inspiredForks,
}: PublicDeckPageActionsProps) {
  const exported = useExportedDeck(deck);
  return (
    <>
      {deck.isHidden ? (
        <div className="mb-4">
          <HiddenNotice target={{ type: "deck", id: deck.id }} />
        </div>
      ) : null}
      <PublicDeckActions
        deckId={deck.id}
        deckName={deck.name}
        buildSlug={deck.shownBuild?.slug}
        isSignedIn={isSignedIn}
        forkCredit={forkCredit}
        inspiredForks={inspiredForks}
        exportAction={<ViewerExportButton deck={exported} />}
      />
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {deck.isOwner ? <OwnerActions deck={deck} /> : null}
        <CopyPageLinkButton className={QUIET_ACTION_CLASS} />
        <EmbedDeckButton
          deckId={deck.id}
          deckName={deck.name}
          isOwner={deck.isOwner}
          className={QUIET_ACTION_CLASS}
        />
        <SavePublicDeckButton
          deckId={deck.id}
          isSignedIn={isSignedIn}
          isOwner={deck.isOwner}
        />
        {deck.isOwner ? null : (
          <ReportButton target={{ type: "deck", id: deck.id }} />
        )}
      </div>
    </>
  );
}
