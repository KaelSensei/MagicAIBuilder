"use client";
/**
 * What is wrong with the deck open in the builder, above its card list: the server's legality
 * verdict (I-42 slice 2) and the alert for what the browser finds by itself.
 *
 * Deck building (ui), in a chunk of its own that `DeckProblemsSlot` loads. `reportDeckProblems`
 * decides which of the two names a card, so that no card is named twice. A guest deck, which the
 * server does not hold, has the alert alone.
 *
 * The player can dismiss the alert; it comes back when the problems change. The verdict cannot be
 * dismissed: closed, it is one line.
 *
 * @module deck/DeckProblems
 */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useDeckLegality } from "@/hooks/useDeckLegality";
import type { DeckFormat } from "@/lib/deck/formats";
import {
  reportDeckProblems,
  type LocalDeckProblems,
} from "@/lib/deck/legality-report";
import type { Deck } from "@/lib/deck/types";
import { BanlistAlert } from "./BanlistAlert";
import { DeckLegalityPanel } from "./DeckLegalityPanel";

/** What the builder tells about its open deck. */
export interface DeckProblemsProps {
  /** The open deck. Give the component the deck's id as its `key`. */
  readonly deck: Deck;
  /** What the browser finds by itself, from the deck's statistics. */
  readonly stats: LocalDeckProblems;
  /** Whether a change of the deck is still on its way to the server. */
  readonly isSaving: boolean;
}

/** The deck's problems: the server's verdict first, then the alert. */
export function DeckProblems({ deck, stats, isSaving }: DeckProblemsProps) {
  const t = useTranslations("deck.cardLegality");
  const { check, heldNames, retry } = useDeckLegality({ deck, isSaving });
  const { illegalCards, alert } = reportDeckProblems({
    check,
    local: stats,
    heldNames,
  });
  return (
    <>
      {check.status !== "off" && (
        <section
          aria-label={t("title")}
          className="border-b border-[var(--line)]"
        >
          <DeckLegalityPanel
            check={check}
            illegalCards={illegalCards}
            format={deck.format}
            onRetry={retry}
          />
        </section>
      )}
      <DeckAlert format={deck.format} found={stats} shown={alert} />
    </>
  );
}

/** The alert, until the player dismisses it or `found`, everything the browser found, changes. */
function DeckAlert({
  format,
  found,
  shown,
}: {
  readonly format: DeckFormat;
  readonly found: LocalDeckProblems;
  /** The part of `found` that the verdict does not name. */
  readonly shown: LocalDeckProblems;
}) {
  const [isDismissed, setIsDismissed] = useState(false);
  const foundKey = [
    found.bannedCards.join("\u0000"),
    found.colorIdentityViolations.join("\u0000"),
    found.commanderRuleIssues.map((issue) => issue.cardId).join("\u0000"),
  ].join("::");

  useEffect(() => {
    setIsDismissed(false);
  }, [foundKey]);

  const hasProblems =
    shown.bannedCards.length > 0 ||
    shown.colorIdentityViolations.length > 0 ||
    shown.commanderRuleIssues.length > 0;
  if (isDismissed || !hasProblems) return null;

  return (
    <div className="border-b border-[var(--line)]">
      <BanlistAlert
        format={format}
        bannedCards={shown.bannedCards}
        colorViolations={shown.colorIdentityViolations}
        rulesIssues={shown.commanderRuleIssues}
        onDismiss={() => setIsDismissed(true)}
        // One line from edge to edge: a margin would take its height from the cards (I-37, I-117).
        className="rounded-none border-0"
      />
    </div>
  );
}
