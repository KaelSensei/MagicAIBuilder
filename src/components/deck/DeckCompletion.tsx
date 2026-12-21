"use client";
/**
 * The page that completes a deck from the player's collection: the proposed cards with the jobs
 * each does, and what stays short (I-76 slice 8, first part).
 *
 * Deck building (ui). It words the answer of `GET /api/decks/[id]/completion` and adds a card only
 * when the player presses its button, one at a time. The proposal is not recomputed after an add:
 * the counts shown already take the cards above into account.
 *
 * The role meter shows each job before and after the proposal (7.1); the average mana value and the
 * Game Changers follow it (7.4).
 *
 * Not responsible for: choosing the cards (`proposeCompletion`), alternatives and applying the whole
 * proposal at once (I-76 slices 8 and 9).
 *
 * @module deck/DeckCompletion
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import { DeckCompletionBasics } from "./DeckCompletionBasics";
import { DeckCompletionFigures } from "./DeckCompletionFigures";
import { DeckCompletionLandSlots } from "./DeckCompletionLandSlots";
import { DeckCompletionLine } from "./DeckCompletionLine";

/** Why there is no proposal, as the page words it (`deck.completion.errors`). */
type CompletionProblem = "noCommander" | "wait" | "failed";

/** An answer other than the proposal, by its HTTP status. */
class CompletionError extends Error {
  readonly problem: CompletionProblem;

  constructor(status: number) {
    super(`Deck completion failed (${status})`);
    this.name = "CompletionError";
    this.problem = problemOf(status);
  }
}

function problemOf(status: number): CompletionProblem {
  if (status === 422) return "noCommander";
  return status === 429 || status === 503 ? "wait" : "failed";
}

async function fetchCompletion(deckId: string): Promise<CompletionAnswer> {
  const response = await fetch(`/api/decks/${deckId}/completion`);
  if (!response.ok) throw new CompletionError(response.status);
  return response.json();
}

interface DeckCompletionProps {
  /** A deck of the signed-in player. */
  readonly deckId: string;
}

/** The proposal for one deck, or why there is none. */
export function DeckCompletion({ deckId }: DeckCompletionProps) {
  const t = useTranslations("deck.completion");
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["deck-completion", deckId],
    queryFn: () => fetchCompletion(deckId),
    retry: false,
    // A proposal costs a read of the whole collection: only the player asks for another.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  if (isFetching) return <output className="block">{t("loading")}</output>;
  if (error) {
    return (
      <div className="space-y-4">
        <p role="alert">
          {t(
            `errors.${error instanceof CompletionError ? error.problem : "failed"}`
          )}
        </p>
        <Button variant="secondary" onClick={() => void refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  return data && <Proposal deckId={deckId} answer={data} />;
}

interface ProposalProps extends DeckCompletionProps {
  readonly answer: CompletionAnswer;
}

function Proposal({ deckId, answer }: ProposalProps) {
  const t = useTranslations("deck.completion");
  const { deckName, bracket, lines, combos, ownedCards, ownedCardsRead } =
    answer;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">
          {t("title", { name: deckName })}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {t("intro", { bracket })}
        </p>
        <p className="text-sm text-[var(--text-secondary)]">{t("limits")}</p>
        {combos.state === "notChecked" && (
          <p className="text-sm">{t("combosNotChecked")}</p>
        )}
        {combos.heldBack.map(({ name, with: partner }) => (
          <p key={name} className="text-sm">
            {t("heldBack", { name, partner, bracket })}
          </p>
        ))}
        {ownedCardsRead < ownedCards && (
          <p className="text-sm">
            {t("partial", { read: ownedCardsRead, total: ownedCards })}
          </p>
        )}
        <ButtonLink href={`/builder/${deckId}`} variant="secondary">
          {t("openDeck")}
        </ButtonLink>
      </header>
      <RoleMeter meter={answer.meter} />
      <DeckCompletionFigures answer={answer} />
      {lines.length === 0 ? (
        <NothingToPropose answer={answer} />
      ) : (
        <ul aria-label={t("lines")} className="space-y-3">
          {lines.map((line) => (
            <DeckCompletionLine
              key={line.scryfallId}
              deckId={deckId}
              line={line}
            />
          ))}
        </ul>
      )}
      <OpenSlots deckId={deckId} answer={answer} />
    </div>
  );
}

/** Each job's count now and with the proposed cards, against the range aimed at (7.1). */
function RoleMeter({ meter }: { readonly meter: CompletionAnswer["meter"] }) {
  const t = useTranslations("deck.completion");
  if (meter.length === 0) return null;
  return (
    <table className="w-full max-w-xl text-sm">
      <caption className="text-left font-semibold">{t("meter.title")}</caption>
      <thead>
        <tr className="text-left text-[var(--text-secondary)]">
          <th scope="col">{t("meter.job")}</th>
          <th scope="col">{t("meter.now")}</th>
          <th scope="col">{t("meter.after")}</th>
          <th scope="col">{t("meter.aim")}</th>
        </tr>
      </thead>
      <tbody>
        {meter.map(({ role, before, after, min, max }) => (
          <tr key={role}>
            <th scope="row" className="text-left font-normal">
              {t(`roles.${role}`)}
            </th>
            <td>{before}</td>
            <td>{after}</td>
            <td>
              {max === null ? t("atLeast", { min }) : t("range", { min, max })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function NothingToPropose({ answer }: { readonly answer: CompletionAnswer }) {
  const t = useTranslations("deck.completion");
  if (answer.openSlots === 0) return <p>{t("full")}</p>;
  if (answer.ownedCards > 0) return <p>{t("none")}</p>;
  return (
    <div className="space-y-3">
      <p>{t("emptyCollection")}</p>
      <ButtonLink href="/collection">{t("openCollection")}</ButtonLink>
    </div>
  );
}

/** The slots the proposal leaves, then the jobs still short. */
function OpenSlots({ deckId, answer }: ProposalProps) {
  const { openSlots, landSlots, basicLands, slotsLeft, shortfalls } = answer;
  const t = useTranslations("deck.completion");
  if (openSlots === 0) return null;
  return (
    <div className="space-y-3 text-sm">
      <DeckCompletionLandSlots answer={answer} />
      {landSlots > 0 && (
        <DeckCompletionBasics deckId={deckId} basicLands={basicLands} />
      )}
      {slotsLeft > 0 && <p>{t("left", { count: slotsLeft })}</p>}
      {shortfalls.length > 0 && (
        <section aria-labelledby="still-short" className="space-y-1">
          <h2 id="still-short" className="font-semibold">
            {t("shortTitle")}
          </h2>
          <ul className="space-y-1 text-[var(--text-secondary)]">
            {shortfalls.map(({ role, missing, because }) => (
              <li key={role}>
                {t(because === "noSlot" ? "shortNoSlot" : "shortNoCandidate", {
                  role: t(`roles.${role}`),
                  count: missing,
                })}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
