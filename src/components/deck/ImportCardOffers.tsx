"use client";
/**
 * "Did you mean Sol Ring?": the card offered for each line of a pasted decklist Scryfall did not
 * find (I-10). Nothing is replaced in silence: a row shows the text typed beside the card, and one
 * press takes the card for that line or gives the line back.
 *
 * Deck building (ui), in the import dialog's preview, under the list of names not found. The
 * offers and what a press does come from `use-import-corrections.ts`.
 *
 * @module components/deck/ImportCardOffers
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { LineId, UnfoundLine } from "@/lib/deck/import-corrections";
import { namesPrinting, printedLineText } from "@/lib/deck/import-printings";
import { printingText } from "@/lib/deck/line-printing";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { CardOffer } from "./use-import-corrections";

interface ImportCardOffersProps {
  readonly offers: readonly CardOffer[];
  /** Every name has its answer: the offers are announced then, once, rather than one by one. */
  readonly answered: boolean;
  /** The import is running: what it adds is settled. */
  readonly disabled: boolean;
  readonly onToggle: (id: LineId, card: ScryfallCard) => void;
}

/** A line's text as written, without its count. */
function typedText(line: UnfoundLine): string {
  return namesPrinting(line) ? printedLineText(line) : line.name;
}

/** One line and its offer. */
function OfferRow({
  offer: { line, card, taken, printingUsed },
  disabled,
  onToggle,
}: Pick<ImportCardOffersProps, "disabled" | "onToggle"> & {
  readonly offer: CardOffer;
}) {
  const t = useTranslations("deck.import.offers");
  const noteId = useId();
  const typed = typedText(line);
  const place = t(`place.${line.place}`);
  return (
    <li>
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 break-words">
          {line.quantity} × {typed}{" "}
          <span className="text-xs text-[var(--text-secondary)]">{place}</span>
        </span>
        <Button
          variant="secondary"
          aria-pressed={taken}
          aria-label={t("take", {
            card: card.name,
            typed,
            quantity: line.quantity,
            place,
          })}
          aria-describedby={printingUsed && noteId}
          disabled={disabled}
          onClick={() => onToggle(line.id, card)}
          className={cn(
            TOUCH_MIN_HEIGHT,
            // A long card name wraps inside its button, which grows with it.
            "max-w-[60%] shrink-0 text-left",
            taken && "border-[var(--accent)] text-[var(--text-primary)]"
          )}
        >
          {taken && <Check className="h-4 w-4 shrink-0" />}
          <span className="min-w-0 [overflow-wrap:anywhere]">{card.name}</span>
        </Button>
      </div>
      {printingUsed && (
        <p id={noteId} className="mt-1 text-xs text-[var(--text-secondary)]">
          {t("printingUsed", {
            card: card.name,
            printing: printingText(printingUsed),
            // A card of the command zone goes in as found; `addCard` prefers a printing owned or held.
            leads: typeof line.id === "string" ? "yes" : "no",
          })}
        </p>
      )}
    </li>
  );
}

/**
 * Lists the offers, or shows nothing while there is none.
 *
 * The live region is always in the page, so a screen reader hears the news when it arrives; its
 * text counts the offers and does not change when one is pressed.
 */
export function ImportCardOffers({
  offers,
  answered,
  disabled,
  onToggle,
}: ImportCardOffersProps) {
  const t = useTranslations("deck.import.offers");
  return (
    <>
      <p aria-live="polite" className="sr-only">
        {answered && offers.length > 0
          ? t("arrived", {
              count: new Set(offers.map(({ line }) => line.id)).size,
            })
          : ""}
      </p>
      {offers.length > 0 && (
        <div className="text-sm text-[var(--text-primary)]">
          <p>{t("title")}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {offers.map((offer) => (
              <OfferRow
                key={`${offer.line.id} ${offer.card.id}`}
                offer={offer}
                disabled={disabled}
                onToggle={onToggle}
              />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
