"use client";
/**
 * What is wrong with the deck open in the builder, above its card list: the alert that names
 * banned cards, cards outside the commander's colours and cards that cannot work with it.
 *
 * Deck building (ui). The player can dismiss the alert; it comes back when the problems change.
 *
 * @module deck/DeckProblems
 */
import { useEffect, useState } from "react";
import type { DeckStats } from "@/lib/deck/analysis-types";
import { BanlistAlert } from "./BanlistAlert";

interface DeckProblemsProps {
  /** The deck's statistics, for the problems the browser finds by itself. */
  readonly stats: Pick<
    DeckStats,
    "bannedCards" | "colorIdentityViolations" | "commanderRuleIssues"
  >;
}

/** The deck's problems; nothing when it has none, or once the player dismissed them. */
export function DeckProblems({ stats }: DeckProblemsProps) {
  const [isDismissed, setIsDismissed] = useState(false);
  const problemsKey = [
    stats.bannedCards.join("\u0000"),
    stats.colorIdentityViolations.join("\u0000"),
    stats.commanderRuleIssues.map((issue) => issue.cardId).join("\u0000"),
  ].join("::");

  useEffect(() => {
    setIsDismissed(false);
  }, [problemsKey]);

  const hasProblems =
    stats.bannedCards.length > 0 ||
    stats.colorIdentityViolations.length > 0 ||
    stats.commanderRuleIssues.length > 0;
  if (isDismissed || !hasProblems) return null;

  return (
    <div className="p-3 border-b border-[var(--line)]">
      <BanlistAlert
        bannedCards={stats.bannedCards}
        colorViolations={stats.colorIdentityViolations}
        rulesIssues={stats.commanderRuleIssues}
        onDismiss={() => setIsDismissed(true)}
      />
    </div>
  );
}
