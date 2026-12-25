"use client";
/**
 * What the saved deck holds beside its main deck (I-19 requirement 1.2): the
 * sideboard, the tokens and game pieces to bring, and the primer.
 *
 * @module components/offline/OfflineDeckParts
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  TOUCH_HEIGHT,
  type ShowsCard,
} from "@/components/deck/TableSearchableDeck";
import { PrimerBlockView } from "@/components/profile/PrimerBlocks";
import { cn } from "@/components/ui/utils";
import { primerCardIndex } from "@/lib/community/primer-card-links";
import { parsePrimer } from "@/lib/community/primer-markdown";
import type { GamePieceEntry } from "@/lib/deck/game-pieces";
import type { TableCard } from "@/lib/deck/table-deck-groups";
import type { TokenLibraryEntry } from "@/lib/deck/token-library";

/** One part under its heading. */
function Part({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section>
      <h2 className="border-b border-[var(--line)] pb-1.5 text-[0.9375rem] font-medium text-[var(--text-primary)]">
        {title}
      </h2>
      <div className="pt-2 text-[0.9375rem] text-[var(--text-secondary)]">
        {children}
      </div>
    </section>
  );
}

/** The sideboard, each card opening whole; nothing when there is none. */
export function SideboardPart({
  cards,
  onShow,
}: ShowsCard & { readonly cards: readonly TableCard[] }) {
  const t = useTranslations("offline.page");
  if (cards.length === 0) return null;
  return (
    <Part title={t("sideboard")}>
      <ul>
        {cards.map((card) => (
          <li key={card.id}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => onShow(card)}
              className={cn(
                "min-h-8 w-full text-left break-words text-[var(--text-primary)] underline-offset-4 hover:underline",
                TOUCH_HEIGHT
              )}
            >
              {card.quantity > 1 ? `${card.quantity} ` : ""}
              {card.name}
            </button>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** The tokens and emblems the deck makes, then its other game pieces. */
export function TokensPart({
  tokens,
  pieces,
}: {
  readonly tokens: readonly TokenLibraryEntry[];
  readonly pieces: readonly GamePieceEntry[];
}) {
  const t = useTranslations("offline.page");
  const tDeck = useTranslations("deck.stats");
  return (
    <>
      <Part title={t("tokens")}>
        {tokens.length === 0 ? <p>{t("noTokens")}</p> : null}
        <ul className="space-y-1">
          {tokens.map(({ kind, name, power, count }) => (
            <li
              key={`${kind}:${name}:${power ?? ""}`}
              className="flex justify-between gap-4"
            >
              <span className="min-w-0 break-words text-[var(--text-primary)]">
                {[name, power, tDeck(`${kind}Kind`)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span className="tabular-nums">×{count}</span>
            </li>
          ))}
        </ul>
      </Part>
      {pieces.length > 0 ? (
        <Part title={tDeck("gamePieces")}>
          <ul className="space-y-1 text-[var(--text-primary)]">
            {pieces.map(({ kind, cardNames }) => (
              <li key={kind}>
                {tDeck("gamePieceLine", {
                  piece: tDeck(`gamePiece.${kind}`),
                  cards: cardNames.join(", "),
                })}
              </li>
            ))}
          </ul>
        </Part>
      ) : null}
    </>
  );
}

/** No card to link to: a mention reads as its name, as the previews need a connection. */
const NO_CARD_LINKS = primerCardIndex([]);

/** The owner's primer, or that there is none. */
export function PrimerPart({ primer }: { readonly primer: string }) {
  const t = useTranslations("offline.page");
  if (primer === "") {
    return (
      <Part title={t("primer")}>
        <p>{t("noPrimer")}</p>
      </Part>
    );
  }
  const blocks = parsePrimer(primer);
  return (
    <Part title={t("primer")}>
      <p className="text-sm">{t("primerLinks")}</p>
      {blocks.map((block, index) => (
        // The saved text never changes while it is read, so its order is its key.
        <PrimerBlockView key={index} block={block} cards={NO_CARD_LINKS} />
      ))}
    </Part>
  );
}
