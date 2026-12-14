"use client";
/**
 * In the bracket audit, the open deck's cards the newest Commander announcement moved, with a link
 * to every change (I-48 slice 5, the notice in the editor).
 *
 * Deck building (ui). It reads the open deck from the store rather than through the badge's props,
 * and the announcement from `GET /api/rules/commander`. It imports types only from the rules
 * contexts: the builder already loads their entry points, so a value taken from one lands in its
 * first load, over its budget, even from the audit's own chunk. The assessment above it
 * already uses today's lists; this says why it may have moved. While the rules load, and when they
 * cannot be read, it shows nothing: the audit stands without it.
 *
 * @module deck/BracketAuditRulesChange
 */
import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { playedDeckCards } from "@/lib/deck/played-deck-cards";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import type { CommanderAnnouncement } from "@/modules/format-rules";
import { StandingLines } from "@/modules/rules-reference/ui/StandingLines";

type NewestAnnouncement = Pick<CommanderAnnouncement, "date" | "changes">;

async function fetchNewestAnnouncement(): Promise<NewestAnnouncement> {
  const response = await fetch("/api/rules/commander");
  if (!response.ok) {
    throw new Error(`Commander rules read failed (${response.status})`);
  }
  return response.json();
}

/** The section, or nothing when the announcement touched no card of the open deck. */
export function BracketAuditRulesChange() {
  const t = useTranslations("deck.bracketAudit.rulesChange");
  const titleId = useId();
  const deck = useDeckStore(({ decks, activeDeckId }) =>
    activeDeckId === null ? undefined : decks[activeDeckId]
  );
  const { data: newest } = useQuery({
    queryKey: ["newest-commander-announcement"],
    queryFn: fetchNewestAnnouncement,
    enabled: deck !== undefined,
    retry: false,
  });
  const changes =
    deck === undefined || newest === undefined
      ? []
      : changesIn(deck, newest.changes);
  if (newest === undefined || changes.length === 0) return null;

  return (
    <section aria-labelledby={titleId} className="space-y-1">
      <h3
        id={titleId}
        className="text-sm font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h3>
      <StandingLines
        standing={{
          banned: [],
          bannedAsCompanion: [],
          changes: [{ date: newest.date, changes }],
        }}
      />
      <Link
        href="/rules/changes"
        className="inline-block min-h-6 text-[var(--accent-text)] underline underline-offset-2"
      >
        {t("all")}
      </Link>
    </section>
  );
}

/**
 * The announcement's changes, cut down to the cards the deck plays. A companion starts outside the
 * deck: it is read against the two ban lists, the other cards against all but the companion's.
 */
function changesIn(
  deck: Deck,
  changes: NewestAnnouncement["changes"]
): NewestAnnouncement["changes"] {
  const cards = playedDeckCards(deck).map(({ name, category }) => ({
    name: name.toLowerCase(),
    isCompanion: category === "companion",
  }));
  return changes
    .map(({ list, added, removed }) => {
      const concerned = new Set(
        cards
          .filter(({ isCompanion }) =>
            isCompanion ? list !== "gameChangers" : list !== "bannedAsCompanion"
          )
          .map(({ name }) => name)
      );
      const isPlayed = (name: string) => concerned.has(name.toLowerCase());
      return {
        list,
        added: added.filter(isPlayed),
        removed: removed.filter(isPlayed),
      };
    })
    .filter(({ added, removed }) => added.length + removed.length > 0);
}
