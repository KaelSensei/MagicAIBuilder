"use client";
/**
 * Lazy entry to the deck's problems above the card list (I-42 slice 2, I-71 slice 7).
 *
 * Deck building (ui). The builder page renders this slot instead of `DeckProblems`: the legality
 * check, the policy that splits the problems, the verdict and the alert arrive in a chunk of their
 * own, since the builder's first load has no room for them (`perf-budgets.json`).
 *
 * @module deck/DeckProblemsSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import type { DeckProblems, DeckProblemsProps } from "./DeckProblems";
import { LEGALITY_ROW } from "./legality-row";

/** The code of the deck's problems, in a chunk of its own. */
export const deckProblemsCode = onDemandPart("DeckProblems", () =>
  import("./DeckProblems").then((module) => module.DeckProblems)
);

interface DeckProblemsSlotProps extends DeckProblemsProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof DeckProblems>;
}

/**
 * `DeckProblems`, loaded on demand, with the same props.
 *
 * Until the chunk arrives, the row that says the legality is being checked holds its place, for a
 * deck the server will be asked about. A chunk that fails to load says so, with Try again.
 */
export function DeckProblemsSlot({
  code = deckProblemsCode,
  ...props
}: DeckProblemsSlotProps) {
  const t = useTranslations("deck.cardLegality");
  const problems = useOnDemandPart(code, true);
  if (problems.status === "ready") {
    const Problems = problems.value;
    return <Problems {...props} />;
  }
  if (problems.status === "failed") {
    return (
      <div className="border-b border-[var(--line)] p-3">
        <OnDemandFailure onRetry={() => void code.load()} />
      </div>
    );
  }
  const { deck } = props;
  if (isGuestDeckId(deck.id) || deck.cardRowCount === 0) return null;
  return (
    <div className="border-b border-[var(--line)]">
      <p className={cn(LEGALITY_ROW, "text-[var(--text-secondary)]")}>
        {t("checking")}
      </p>
    </div>
  );
}
