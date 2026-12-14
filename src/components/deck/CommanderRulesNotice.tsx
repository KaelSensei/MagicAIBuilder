"use client";
/**
 * The deck list's notice that the Commander rules changed and touched some of the player's decks
 * (I-48 slice 5, requirements 3.3 and 3.5).
 *
 * Deck building (ui). It shows nothing while the answer loads, when no deck is concerned, when the
 * check fails (the list works without it), or once the player hid it. Hiding is remembered in this
 * browser for that announcement only, so the next one shows again.
 *
 * @module deck/CommanderRulesNotice
 */
import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollText, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { RulesChangesAnswer } from "@/lib/deck/rules-changes-answer";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";

/** Holds the day of the last announcement whose notice the player hid. */
const HIDDEN_DAY_KEY = "mab-rules-notice-hidden";

async function fetchRulesChanges(): Promise<RulesChangesAnswer> {
  const response = await fetch("/api/decks/rules-changes");
  if (!response.ok) {
    throw new Error(`Rules changes check failed (${response.status})`);
  }
  return response.json();
}

/** The notice, for a signed-in player's deck list. */
export function CommanderRulesNotice() {
  const t = useTranslations("deck.rulesNotice");
  const format = useFormatter();
  const titleId = useId();
  const [hiddenDay, setHiddenDay] = useState(readHiddenDay);
  const { data } = useQuery({
    queryKey: ["deck-rules-changes"],
    queryFn: fetchRulesChanges,
    retry: false,
  });

  if (!data || data.deckCount === 0 || data.announcedOn === hiddenDay) {
    return null;
  }

  const hide = () => {
    setHiddenDay(data.announcedOn);
    storeHiddenDay(data.announcedOn);
  };

  return (
    <section
      aria-labelledby={titleId}
      className="mb-6 flex items-start gap-3 rounded-[var(--lumen-radius-lg)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
    >
      <ScrollText
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]"
      />
      <div className="min-w-0 flex-1 text-sm">
        <h2 id={titleId} className="font-semibold text-[var(--text-primary)]">
          {t("title", { date: announcementDayText(format, data.announcedOn) })}
        </h2>
        <p className="mt-1 text-[var(--text-secondary)]">
          {t("decks", { count: data.deckCount })}{" "}
          <Link
            href="/rules/changes"
            className="font-medium text-[var(--accent-text)] underline"
          >
            {t("link")}
          </Link>
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={hide}
        aria-label={t("dismiss")}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </section>
  );
}

/** The hidden announcement's day, or null when there is none or the browser refuses storage. */
function readHiddenDay(): string | null {
  try {
    return globalThis.localStorage?.getItem(HIDDEN_DAY_KEY) ?? null;
  } catch {
    return null;
  }
}

function storeHiddenDay(day: string): void {
  try {
    globalThis.localStorage?.setItem(HIDDEN_DAY_KEY, day);
  } catch {
    // Storage refused: the notice stays hidden until the page is loaded again.
  }
}
