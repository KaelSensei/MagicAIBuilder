"use client";
/**
 * The card panel: the card the player looks at, both faces, with its Oracle
 * text, its price, whether they own it, and its rulings and pages elsewhere
 * (I-37 requirement 6.2). It only reads the card.
 *
 * Deck building (ui), loaded on demand by `CardPanelSlot`, which holds its
 * place. Everything it shows is on the deck's row, or in the translations the
 * editor already asked for: passing over cards sends no request but their
 * images', and rulings are asked for on a press. It says nothing to a screen
 * reader by itself, so that the pointer does not read the deck aloud.
 *
 * @module deck/CardPanel
 */
import { useLocale, useTranslations } from "next-intl";
import { CardRulingsPanel } from "@/components/card/CardRulingsPanel";
import { useLocalizedDeckText } from "@/components/card/LocalizedDeckTextContext";
import { ManaCostWithWords } from "@/components/card/ManaCostWithWords";
import { DeckCardOwnershipBadge } from "@/components/collection/DeckCardOwnershipBadge";
import { useCardInViewStore } from "@/components/deck/card-in-view";
import {
  cardPanelSides,
  type CardSide,
} from "@/components/deck/card-panel-sides";
import { StackCardFace } from "@/components/deck/StackParts";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { formatUsdPrice } from "@/i18n/number-format";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { edhrecCardUrl, scryfallPrintingUrl } from "@/lib/scryfall/card-links";

/** What the editor hands to the panel. */
export interface CardPanelProps {
  readonly deck: Pick<
    Deck,
    "commander" | "partner" | "companion" | "cards" | "maybeboard"
  >;
}

const LINK_CLASS = "font-medium text-[var(--accent-text)] hover:underline";

/** One printed side: its image, then each of its parts. */
function Side({ side }: { readonly side: CardSide }) {
  return (
    <>
      <StackCardFace name={side.parts[0].name} imageUri={side.imageUri} />
      {side.parts.map(({ name, manaCost, typeLine, oracleText }) => (
        <div key={name} className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 text-sm font-semibold wrap-anywhere text-[var(--text-primary)]">
              {name}
            </h2>
            <div className="shrink-0 pt-0.5">
              <ManaCostWithWords manaCost={manaCost} />
            </div>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{typeLine}</p>
          <p className="text-[0.8125rem] leading-5 whitespace-pre-line text-[var(--text-primary)]">
            {oracleText}
          </p>
        </div>
      ))}
    </>
  );
}

/** The price of the deck's printing, whether it is owned, and where to read more. */
function Facts({ card }: { readonly card: DeckCard }) {
  const t = useTranslations("deck.stats");
  const locale = useLocale();
  const { name, price, scryfallId } = card;
  const scryfallUrl = scryfallPrintingUrl(scryfallId);
  return (
    <div className="space-y-2 border-y border-[var(--line)] py-2 text-xs text-[var(--text-secondary)]">
      <p className="flex flex-wrap items-center gap-2 tabular-nums">
        {price === null ? t("priceUnknown") : formatUsdPrice(locale, price)}
        <DeckCardOwnershipBadge card={card} />
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        {scryfallUrl && (
          <OutboundLink href={scryfallUrl} className={LINK_CLASS}>
            Scryfall
          </OutboundLink>
        )}
        <OutboundLink href={edhrecCardUrl(name)} className={LINK_CLASS}>
          EDHREC
        </OutboundLink>
      </p>
      {scryfallUrl && scryfallId && (
        <CardRulingsPanel key={scryfallId} cardId={scryfallId} />
      )}
    </div>
  );
}

/** Shows a card from its top, however far the one before it was scrolled. */
function scrollToTop(content: HTMLElement | null): void {
  content?.parentElement?.scrollTo?.(0, 0);
}

function CardInPanel({ card }: { readonly card: DeckCard }) {
  const [front, ...others] = cardPanelSides(
    card,
    useLocalizedDeckText(card.name)
  );
  return (
    <div ref={scrollToTop} className="space-y-3">
      <Side side={front} />
      <Facts card={card} />
      {others.map((side) => (
        <Side key={side.imageUri} side={side} />
      ))}
    </div>
  );
}

/** The card looked at last, or how to choose one while there is none. */
export function CardPanel({ deck }: CardPanelProps) {
  const t = useTranslations("builder.cardPanel");
  const cardId = useCardInViewStore((state) => state.cardId);
  const { commander, partner, companion, cards, maybeboard } = deck;
  const card = [commander, partner, companion, ...cards, ...maybeboard].find(
    (held) => held?.id === cardId
  );
  if (!card) {
    return <p className="text-sm text-[var(--text-secondary)]">{t("empty")}</p>;
  }
  return <CardInPanel key={card.id} card={card} />;
}
