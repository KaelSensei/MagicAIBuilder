"use client";
/**
 * The saved deck, read at a table (I-19 slice 3): its date first, then the
 * commander, the list, the sideboard, the tokens and the primer.
 *
 * It reuses the live site's table view (`deck/TableDeckReader`) and only
 * reads: no control here changes the deck (requirement 2.1).
 *
 * @module components/offline/OfflineDeckView
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { TableDeckReader } from "@/components/deck/TableDeckReader";
import type { OfflineCopy } from "@/lib/offline/copy-store";
import type { OfflineCard, OfflineDeck } from "@/lib/offline/offline-deck";
import { DeleteCopyButton } from "./DeleteCopyButton";
import { CardPicture, CardText } from "./OfflineCardParts";
import { PrimerPart, SideboardPart, TokensPart } from "./OfflineDeckParts";
import { AskedPageNotice, OfflineLinks } from "./OfflineLinks";
import { useOfflineText } from "./use-offline-text";

interface CopyNoticeProps {
  readonly copy: OfflineCopy;
  readonly readableUntil: number;
}

/** How old the list is, how long it opens, and what it cannot do. */
function CopyNotice({ copy, readableUntil }: CopyNoticeProps) {
  const t = useTranslations("offline.page");
  const { moment } = useOfflineText();
  return (
    <div className="mt-4 space-y-1 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)]">
      <p className="text-lg font-semibold text-[var(--text-primary)]">
        {t("savedOn", { date: moment(copy.savedAt) })}
      </p>
      <p>{t("stale")}</p>
      <p className="font-medium text-[var(--text-primary)]">{t("readOnly")}</p>
      <p>{t("needsConnection")}</p>
      <p>{t("readableUntil", { date: moment(readableUntil) })}</p>
      {copy.missingPictures > 0 ? (
        <p>{t("missing", { count: copy.missingPictures })}</p>
      ) : null}
    </div>
  );
}

/** How the open card is shown. The two sizes stay from one card to the next. */
function useCardReading(cards: readonly OfflineCard[]) {
  const [turnedCard, setTurnedCard] = useState<string | null>(null);
  const [isPictureLarge, setIsPictureLarge] = useState(false);
  const [isTextLarge, setIsTextLarge] = useState(false);
  const byId = useMemo(
    () => new Map(cards.map((card) => [card.id, card])),
    [cards]
  );
  return {
    isPictureLarge,
    isTextLarge,
    togglePicture: () => setIsPictureLarge((isLarge) => !isLarge),
    toggleText: () => setIsTextLarge((isLarge) => !isLarge),
    /** Each card opens on its front. */
    startOver: () => setTurnedCard(null),
    turn: (id: string) =>
      setTurnedCard((turned) => (turned === id ? null : id)),
    /** The card's text and the face on top, or null for a card without text. */
    read: (id: string) => {
      const card = byId.get(id);
      const face = card?.faces[turnedCard === id ? 1 : 0] ?? card?.faces[0];
      return card && face ? { card, face } : null;
    },
  };
}

interface OfflineDeckViewProps extends CopyNoticeProps {
  readonly deck: OfflineDeck;
  readonly onDelete: () => Promise<void>;
}

/** The saved deck, with what the player may do with the copy. */
export function OfflineDeckView({
  copy,
  deck,
  readableUntil,
  onDelete,
}: OfflineDeckViewProps) {
  const reading = useCardReading(deck.cards);

  return (
    <>
      <AskedPageNotice />
      <TableDeckReader
        deck={deck.table}
        otherCards={deck.sideboard}
        onCardChange={reading.startOver}
        notice={<CopyNotice copy={copy} readableUntil={readableUntil} />}
        renderPicture={({ id }) => {
          const shown = reading.read(id);
          return shown ? (
            <CardPicture
              key={`${id}:${shown.face.name}`}
              face={shown.face}
              isLarge={reading.isPictureLarge}
            />
          ) : null;
        }}
        renderDetails={({ id }) => {
          const shown = reading.read(id);
          return shown ? <CardText {...shown} reading={reading} /> : null;
        }}
      >
        {({ onShow }) => (
          <div className="mt-4 max-w-3xl space-y-8">
            <SideboardPart cards={deck.sideboard} onShow={onShow} />
            <TokensPart tokens={deck.tokens} pieces={deck.pieces} />
            <PrimerPart primer={deck.primer} />
          </div>
        )}
      </TableDeckReader>
      <div className="mt-10 border-t border-[var(--line)] pt-4">
        <DeleteCopyButton name={deck.name} onDelete={onDelete} />
        <OfflineLinks />
      </div>
    </>
  );
}
