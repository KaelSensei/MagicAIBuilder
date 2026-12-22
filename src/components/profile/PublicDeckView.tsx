"use client";
/**
 * The public page of a deck (`/deck/[id]`), open to visitors without an
 * account: the commander, the list, then the primer and the discussion.
 *
 * Community context (ui). The list comes before the discussion because it is
 * what a visitor opens the page for.
 *
 * @module profile/PublicDeckView
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Check, Link2, Pencil } from "lucide-react";
import type { PublicDeck } from "@/lib/deck/public-deck";
import { publicDeckCardCount } from "@/lib/deck/public-deck-card-count";
import type { InspiredForks } from "@/lib/deck/inspired-forks";
import { DeckRatingPanel } from "@/components/community/DeckRatingPanel";
import { DeckCommentPanel } from "@/components/community/DeckCommentPanel";
import { PublicDeckPrimer } from "./PublicDeckPrimer";
import { PublicDeckActions } from "./PublicDeckActions";
import { FocusedFeedbackPanel } from "@/components/community/FocusedFeedbackPanel";
import { DeckReportButton } from "@/components/community/DeckReportButton";
import { SavePublicDeckButton } from "@/components/community/SavePublicDeckButton";
import { DataAsOfLine } from "@/components/deck/DataAsOfLine";
import { DeckDatesLine } from "@/components/deck/DeckDatesLine";
import { DeckShowcase } from "@/components/deck/DeckShowcase";
import { DECK_PAGE_CLASS } from "@/components/deck/deck-showcase-layout";
import { ViewerExportButton } from "@/components/deck/ViewerExportButton";
import { currentDataAsOfFacts } from "@/lib/deck/data-as-of";
import {
  commandSlotOf,
  isCommanderRow,
} from "@/lib/deck/bulk-edit-command-zone";
import { bracketTagClass } from "@/components/deck/bracket-badge-styles";

interface PublicDeckViewProps {
  readonly deck: PublicDeck;
  /** Anonymous viewers see the aggregate but cannot rate. */
  readonly isSignedIn: boolean;
  /** The public decks forked from this one, read by the page. */
  readonly inspiredForks?: InspiredForks;
}

const QUIET_ACTION_CLASS =
  "flex items-center gap-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]";

/** Who built the deck, linked to their profile when they have one. */
function DeckAuthor({ user }: { readonly user: PublicDeck["user"] }) {
  const t = useTranslations("deck");
  const name = user?.name ?? user?.username ?? t("community.anonymous");

  return (
    <span className="flex items-center gap-2 text-[var(--text-primary)]">
      {user?.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" className="h-5 w-5 rounded-full" />
      ) : null}
      {user?.username ? (
        <Link
          href={`/u/${user.username}`}
          className="underline-offset-4 hover:underline"
        >
          {name}
        </Link>
      ) : (
        <span>{name}</span>
      )}
    </span>
  );
}

/** The deck's name, its commanders and its facts. */
function PublicDeckHeader({ deck }: { readonly deck: PublicDeck }) {
  const t = useTranslations("deck");
  const commanders = deck.cards.filter(isCommanderRow);
  const totalCards = publicDeckCardCount(deck.cards);
  const commanderNames = commanders.map((card) => card.name).join(" + ");

  return (
    <header>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance text-[var(--text-primary)] md:text-[2.25rem]">
        {deck.name}
      </h1>
      {commanderNames && commanderNames !== deck.name ? (
        <p className="mt-1.5 text-[var(--text-secondary)]">{commanderNames}</p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.8125rem] text-[var(--text-secondary)]">
        <DeckAuthor user={deck.user} />
        <span
          className={`rounded border px-1 text-xs leading-[18px] font-medium tabular-nums ${bracketTagClass(deck.targetBracket)}`}
        >
          {t("public.bracket", { bracket: deck.targetBracket })}
        </span>
        <span className="capitalize">{deck.format}</span>
        <span className="tabular-nums">
          {t("share.cardCountLabel", { count: totalCards })}
        </span>
        {deck.isAIGenerated ? <span>{t("public.aiGenerated")}</span> : null}
        <DeckDatesLine
          createdAt={deck.createdAt}
          updatedAt={deck.updatedAt}
          className="text-[0.8125rem]"
        />
      </div>
    </header>
  );
}

/** Copies the page's address, then says so for two seconds. */
function CopyLinkButton() {
  const t = useTranslations("deck.share");
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={() => void copyLink()}
      className={QUIET_ACTION_CLASS}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {copied ? t("copiedLink") : t("copyLink")}
    </button>
  );
}

/** The public deck page's content. */
export function PublicDeckView({
  deck,
  isSignedIn,
  inspiredForks,
}: PublicDeckViewProps) {
  const t = useTranslations("deck");
  const commandZone = (["commander", "partner"] as const).flatMap(
    (slot) => deck.cards.find((card) => commandSlotOf(card) === slot) ?? []
  );
  const nonCommanderCards = deck.cards.filter((card) => !isCommanderRow(card));
  const viewer = { isSignedIn, isOwner: deck.isOwner };

  return (
    <main className={DECK_PAGE_CLASS}>
      <DeckShowcase
        commandZone={commandZone}
        cards={nonCommanderCards}
        header={<PublicDeckHeader deck={deck} />}
        actions={
          <>
            <PublicDeckActions
              deckId={deck.id}
              deckName={deck.name}
              isSignedIn={isSignedIn}
              forkedFrom={
                deck.forkedFromDeckId && deck.forkedFromDeckName
                  ? {
                      id: deck.forkedFromDeckId,
                      name: deck.forkedFromDeckName,
                      author: deck.forkedFromUserName ?? null,
                    }
                  : undefined
              }
              inspiredForks={inspiredForks}
              exportAction={<ViewerExportButton deck={deck} />}
            />
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              {deck.isOwner ? (
                <Link
                  href={`/builder/${deck.id}`}
                  className={QUIET_ACTION_CLASS}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("share.editDeck")}
                </Link>
              ) : null}
              <CopyLinkButton />
              <SavePublicDeckButton deckId={deck.id} {...viewer} />
              <DeckReportButton deckId={deck.id} {...viewer} />
            </div>
          </>
        }
      >
        <div className="max-w-3xl space-y-10 pt-4">
          {deck.description?.trim() ? (
            <PublicDeckPrimer
              description={deck.description}
              cards={deck.cards}
              labels={{
                contents: t("description.primerContents"),
                copy: t("description.copyPrimer"),
                copied: t("description.primerCopied"),
                download: t("description.downloadPrimer"),
              }}
            />
          ) : null}
          <FocusedFeedbackPanel
            deckId={deck.id}
            isOwner={deck.isOwner}
            initialEnabled={deck.seekingFeedback ?? false}
            initialQuestion={deck.feedbackQuestion ?? ""}
            labels={{
              title: t("feedback.title"),
              ownerHint: t("feedback.ownerHint"),
              enable: t("feedback.enable"),
              questionLabel: t("feedback.questionLabel"),
              placeholder: t("feedback.placeholder"),
              save: t("feedback.save"),
              saving: t("feedback.saving"),
              error: t("feedback.error"),
            }}
          />
          <DeckCommentPanel deckId={deck.id} {...viewer} />
          <DeckRatingPanel deckId={deck.id} {...viewer} />
          <DataAsOfLine facts={currentDataAsOfFacts()} />
        </div>
      </DeckShowcase>
    </main>
  );
}
