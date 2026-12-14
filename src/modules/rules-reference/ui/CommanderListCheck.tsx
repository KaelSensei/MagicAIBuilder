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
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-2"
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
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 text-sm"
      />
      <button
        type="submit"
        className="w-fit rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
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
  // Card names hold commas, so a comma cannot separate them.
  const names = (cards: readonly string[]) => cards.join(" · ");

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
      {banned.length > 0 && (
        <p className="text-red-400">
          {t("check.banned", { names: names(banned) })}
        </p>
      )}
      {bannedAsCompanion.length > 0 && (
        <p className="text-red-400">
          {t("check.bannedAsCompanion", { names: names(bannedAsCompanion) })}
        </p>
      )}
      {gameChangers.length > 0 && (
        <p>
          {t("check.gameChangers", {
            count: gameChangers.length,
            names: names(gameChangers),
          })}
        </p>
      )}
      {changes.flatMap(({ date, changes: lists }) =>
        lists.flatMap(({ list, added, removed }) =>
          (
            [
              ["added", added],
              ["removed", removed],
            ] as const
          ).map(([direction, cards]) =>
            cards.length === 0 ? null : (
              <p key={`${date}-${list}-${direction}`}>
                {t("check.change", {
                  date: announcementDayText(format, date),
                  label: t(`${list}.${direction}`, { count: cards.length }),
                  names: names(cards),
                })}
              </p>
            )
          )
        )
      )}
    </>
  );
}
