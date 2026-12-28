"use client";
/**
 * The owned cards proposed for the place of one deck card: what both do, by their own texts, or why
 * there is none (I-76 requirements 9.2 and 9.4).
 *
 * Deck building (ui). It words the answer and computes no reason. It says what a card does not do as
 * well, and never that two cards are equal.
 *
 * @module deck/SubstituteOptions
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/help/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { SubstituteProposalAnswer } from "@/hooks/useOwnedSwap";
import type { SubstituteAnswerCard } from "@/lib/deck/substitute-answer";
import { CompletionWriteButton } from "./CompletionWriteButton";
import { DeckCompletionDrops } from "./DeckCompletionDrops";

interface SubstituteOptionsProps {
  readonly deckId: string;
  /** The card replaced, in the player's language. */
  readonly name: string;
  readonly answer: SubstituteProposalAnswer;
  readonly onSwapIn: (incoming: SubstituteAnswerCard) => void;
  /** Why the last swap was refused, above the cards. */
  readonly refusal: ReactNode;
}

/** The replaced card's jobs, then up to three cards, then what was left out. */
export function SubstituteOptions({
  deckId,
  name,
  answer,
  onSwapIn,
  refusal,
}: SubstituteOptionsProps) {
  const t = useTranslations("deck");
  const { missing, substitutes, combos, ownedCards, ownedCardsRead } = answer;
  return (
    <div className="space-y-4">
      {missing.jobs.length > 0 && (
        <div>
          <p>{t("substitute.jobs", { name })}</p>
          <ul className="mt-1 ml-4 list-disc space-y-1">
            {missing.jobs.map(({ role, line }) => (
              <li key={role}>
                {t(`completion.roles.${role}`)}
                <JobText line={line} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {refusal}
      {substitutes.length === 0 ? (
        <NoSubstitute name={name} answer={answer} />
      ) : (
        <>
          <div className="space-y-2 text-[var(--text-secondary)]">
            <p>{t("substitute.note")}</p>
            <p>{t("substitute.what")}</p>
            {combos.state === "notChecked" && (
              <p>{t("completion.combosNotChecked")}</p>
            )}
          </div>
          <ul aria-label={t("substitute.options")} className="space-y-3">
            {substitutes.map((card) => (
              <li
                key={card.scryfallId}
                className="space-y-2 rounded-lg border border-[var(--line)] p-3"
              >
                <Reasons card={card} name={name} missing={missing} />
                <CompletionWriteButton
                  deckId={deckId}
                  onPress={() => onSwapIn(card)}
                >
                  {t("completion.swapIn", { name: card.name })}
                </CompletionWriteButton>
              </li>
            ))}
          </ul>
        </>
      )}
      {ownedCardsRead < ownedCards && (
        <p>
          {t("completion.partial", { read: ownedCardsRead, total: ownedCards })}
        </p>
      )}
      <DeckCompletionDrops answer={answer} />
    </div>
  );
}

/** One card: its type and mana value, each job shared, and the jobs the deck would lose with it. */
function Reasons({
  card,
  name,
  missing,
}: Pick<SubstituteOptionsProps, "name"> & {
  readonly card: SubstituteAnswerCard;
  readonly missing: SubstituteProposalAnswer["missing"];
}) {
  const t = useTranslations("deck");
  const shared = new Set(card.sharedJobs.map(({ role }) => role));
  const lost = missing.jobs.filter(({ role }) => !shared.has(role));
  return (
    <div className="space-y-1">
      <p className="font-semibold">{card.name}</p>
      <p className="text-[var(--text-secondary)]">
        {card.typeLine} ·{" "}
        {t("substitute.manaValue", {
          value: card.manaValue,
          missing: missing.manaValue,
          name,
        })}
      </p>
      {card.availability === "considering" && (
        <p>{t("completion.considering")}</p>
      )}
      {card.sharedJobs.map(({ role, line }) => (
        <div key={role}>
          <p>{t("substitute.does", { role: t(`completion.roles.${role}`) })}</p>
          <JobText line={line} />
        </div>
      ))}
      {lost.length > 0 && (
        <p>
          {t("substitute.doesNot", {
            roles: lost
              .map(({ role }) => t(`completion.roles.${role}`))
              .join(", "),
          })}
        </p>
      )}
    </div>
  );
}

/** The card's own words that give the job. */
function JobText({ line }: { readonly line: string }) {
  return <p className="text-xs text-[var(--text-secondary)]">{line}</p>;
}

/** Why no card is proposed (9.4). */
function NoSubstitute({
  name,
  answer: { missing, drops, ownedCards },
}: Pick<SubstituteOptionsProps, "name" | "answer">) {
  const t = useTranslations("deck");
  if (missing.jobs.length === 0)
    return <p>{t("substitute.noJob", { name })}</p>;
  if (drops.total > 0) return <p>{t("substitute.keptOut")}</p>;
  if (ownedCards > 0) return <p>{t("substitute.none")}</p>;
  return (
    <EmptyState
      action={
        <ButtonLink href="/collection" className={TOUCH_MIN_HEIGHT}>
          {t("completion.openCollection")}
        </ButtonLink>
      }
      help="cards-you-own"
    >
      {t("completion.emptyCollection")}
    </EmptyState>
  );
}
