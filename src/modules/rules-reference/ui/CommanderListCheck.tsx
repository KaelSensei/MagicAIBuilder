"use client";
/**
 * "Is your deck affected?": a pasted decklist read against the Commander banned list, the Game
 * Changers and each announcement, with no account (I-48 slice 4).
 *
 * Rules reference context, `ui/`. The list stays in the browser. It answers on names alone, so it
 * gives no bracket and does not validate the deck.
 *
 * @module rules-reference/ui/CommanderListCheck
 */
import { useId, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { parseTextDecklist } from "@/lib/deck/import";
import {
  commanderListStanding,
  type CommanderListStanding,
  type CommanderRulesHistory,
} from "@/modules/rules-reference/domain/commander-list-standing";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";
import { StandingLines } from "@/modules/rules-reference/ui/StandingLines";

/** What the last check read: how many different cards, and where they stand. */
interface CheckedList {
  readonly cardCount: number;
  readonly standing: CommanderListStanding;
}

/** The paste field, its button and the answer, which goes away as soon as the list is edited. */
export function CommanderListCheck({
  rules,
  announcements,
}: CommanderRulesHistory) {
  const t = useTranslations("rules.changes.check");
  const fieldId = useId();
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<CheckedList | null>(null);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setChecked(checkList(text, { rules, announcements }));
      }}
      className="max-w-3xl border-t border-[var(--line)] pt-6 flex flex-col gap-2"
    >
      <label htmlFor={fieldId} className="text-lg font-semibold">
        {t("label")}
      </label>
      <p
        id={`${fieldId}-hint`}
        className="text-sm text-[var(--text-secondary)]"
      >
        {t("hint")}
      </p>
      <textarea
        id={fieldId}
        aria-describedby={`${fieldId}-hint`}
        rows={6}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setChecked(null);
        }}
        className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
      />
      <button
        type="submit"
        className="w-fit [@media(pointer:coarse)]:min-h-11 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)]"
      >
        {t("submit")}
      </button>
      <output className="flex flex-col gap-1 text-sm">
        {checked && (
          <Answer {...checked} since={announcements[0]?.date ?? ""} />
        )}
      </output>
    </form>
  );
}

/** Cards under consideration and the sideboard are not in a Commander deck, so they are left out. */
function checkList(text: string, history: CommanderRulesHistory): CheckedList {
  const { commander, partner, companion, cards } = parseTextDecklist(text);
  const names = [
    commander,
    partner,
    ...cards.flatMap(({ name, zone }) =>
      zone === undefined || zone === "main" ? [name] : []
    ),
  ].filter((name) => name !== null);
  const different = new Set(
    [...names, ...(companion === null ? [] : [companion])].map((name) =>
      name.toLowerCase()
    )
  );

  return {
    cardCount: different.size,
    standing: commanderListStanding({ cards: names, companion }, history),
  };
}

function Answer({
  cardCount,
  standing,
  since,
}: CheckedList & { readonly since: string }) {
  const t = useTranslations("rules.changes");
  const format = useFormatter();
  if (cardCount === 0) return <p>{t("check.empty")}</p>;

  const { banned, bannedAsCompanion, gameChangers, changes } = standing;
  const untouched =
    banned.length +
      bannedAsCompanion.length +
      gameChangers.length +
      changes.length ===
    0;

  return (
    <>
      <p>{t("check.read", { count: cardCount })}</p>
      {untouched && (
        <p>
          {t("check.untouched", {
            date: announcementDayText(format, since),
          })}
        </p>
      )}
      <StandingLines standing={standing} />
    </>
  );
}
