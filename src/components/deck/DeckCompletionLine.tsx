"use client";
/**
 * One proposed card: its jobs with the card's own text and the count each moves, and the button that
 * adds it to the deck (I-76 slice 8, first part).
 *
 * Deck building (ui). The add goes through the deck's own route, which applies the copy limit. Not
 * responsible for the rest of the proposal.
 *
 * @module deck/DeckCompletionLine
 */
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import {
  useCompletionWriteTurn,
  type CompletionWrite,
} from "@/hooks/useCompletionWrites";
import { addCard } from "@/lib/db/deck-api";
import type { CompletionAnswerLine } from "@/lib/deck/completion-answer";
import type { FilledRole } from "@/lib/deck/propose-completion";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import { useDeckStore } from "@/lib/deck/store";
import { getCardById } from "@/lib/scryfall/client";

interface DeckCompletionLineProps {
  readonly deckId: string;
  readonly line: CompletionAnswerLine;
  /** True once the card is in the deck, by this button or with the whole proposal. */
  readonly isAdded: boolean;
  readonly onAdded: (write: CompletionWrite) => void;
}

/** The card, its reasons and its button. */
export function DeckCompletionLine({
  deckId,
  line,
  isAdded,
  onAdded,
}: DeckCompletionLineProps) {
  const t = useTranslations("deck.completion");
  const reloadDeck = useDeckStore((state) => state.reloadDeckOnNextOpen);
  const { name, typeLine, manaValue, availability, fills } = line;
  const { mutationKey, isBusy, whenIdle } = useCompletionWriteTurn(deckId);
  const add = useMutation({
    mutationKey,
    mutationFn: async () => {
      const card = await getCardById(line.scryfallId);
      return addCard({ deckId }, addCardPayload(makeDeckCard(card)));
    },
    onSuccess: ({ version }) => {
      onAdded({ items: [line.scryfallId], version });
      // The builder may hold this deck without the card just written.
      reloadDeck(deckId);
    },
  });

  return (
    <li className="flex flex-col gap-3 rounded-[var(--lumen-radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-2 text-sm [overflow-wrap:anywhere]">
        <div>
          <p className="font-semibold">{name}</p>
          <p className="text-[var(--text-secondary)]">
            {typeLine} · {t("manaValue", { value: manaValue })}
          </p>
          {availability === "considering" && <p>{t("considering")}</p>}
        </div>
        <ul className="space-y-1">
          {fills.map((fill) => (
            <li key={fill.role}>
              <Reason fill={fill} />
            </li>
          ))}
        </ul>
      </div>
      <div className="shrink-0 text-sm">
        {isAdded ? (
          // With the whole proposal, that button speaks for every card.
          <output className="block" aria-live={add.isIdle ? "off" : undefined}>
            {t("added", { name })}
          </output>
        ) : (
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => whenIdle(add.mutate)}
          >
            {t("add", { name })}
          </Button>
        )}
        {add.isError && !isAdded && (
          <p role="alert">{t("addFailed", { name })}</p>
        )}
      </div>
    </li>
  );
}

function Reason({
  fill: { role, line, from, min, max },
}: {
  readonly fill: FilledRole;
}) {
  const t = useTranslations("deck.completion");
  return (
    <>
      <p>
        {t("fills", {
          role: t(`roles.${role}`),
          from,
          to: from + 1,
          target:
            max === null ? t("atLeast", { min }) : t("range", { min, max }),
        })}
      </p>
      <p className="text-xs text-[var(--text-secondary)]">{line}</p>
    </>
  );
}
