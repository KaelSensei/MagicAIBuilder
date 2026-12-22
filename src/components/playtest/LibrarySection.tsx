"use client";
/**
 * One titled section of the library search: a checkbox per card name, and how many copies to
 * take once a card with several copies is chosen.
 *
 * Context: playtest, the UI. `LibraryPicker` draws two of them and holds the choice.
 *
 * @module components/playtest/LibrarySection
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type { ChosenCopies, LibraryEntry } from "@/lib/playtest/library-list";

/** Sets how many copies of a card are chosen; 0 takes the choice back. */
export type ChooseCopies = (cardName: string, count: number) => void;

interface LibrarySectionProps {
  readonly title: string;
  readonly entries: readonly LibraryEntry[];
  readonly chosen: ChosenCopies;
  readonly onChoose: ChooseCopies;
}

/** The section's heading and its list, or nothing when no card is in it. */
export function LibrarySection({
  title,
  entries,
  chosen,
  onChoose,
}: LibrarySectionProps) {
  const titleId = useId();
  if (entries.length === 0) return null;

  return (
    <section>
      <h3
        id={titleId}
        className="border-b border-[var(--line)] pb-1 text-xs font-medium text-[var(--text-secondary)]"
      >
        {title}
      </h3>
      <ul aria-labelledby={titleId}>
        {entries.map((entry) => (
          <LibraryRow
            key={entry.cardName}
            entry={entry}
            count={chosen.get(entry.cardName) ?? 0}
            onChoose={onChoose}
          />
        ))}
      </ul>
    </section>
  );
}

/** One card: its checkbox, its copies left, and the number to take while it is chosen. */
function LibraryRow({
  entry,
  count,
  onChoose,
}: {
  readonly entry: LibraryEntry;
  readonly count: number;
  readonly onChoose: ChooseCopies;
}) {
  const t = useTranslations("playtest.librarySearch");
  const { cardName, name, cardIds } = entry;
  const copies = cardIds.length;
  const isChosen = count > 0;

  return (
    <li className="flex items-center gap-3 text-sm text-[var(--text-primary)]">
      <label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-3 [@media(pointer:coarse)]:min-h-11">
        <input
          type="checkbox"
          checked={isChosen}
          onChange={() => onChoose(cardName, isChosen ? 0 : 1)}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        <span className="min-w-0 break-words">
          {name}
          {copies > 1 && (
            <span className="text-xs text-[var(--text-secondary)]">
              {" "}
              {t("copies", { count: copies })}
            </span>
          )}
        </span>
      </label>
      {isChosen && copies > 1 && (
        <select
          value={count}
          onChange={(event) => onChoose(cardName, Number(event.target.value))}
          aria-label={t("copiesToTake", { name })}
          className="min-h-10 shrink-0 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--background)] px-2 text-sm text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
        >
          {cardIds.map((id, index) => (
            <option key={id} value={index + 1}>
              {index + 1}
            </option>
          ))}
        </select>
      )}
    </li>
  );
}
