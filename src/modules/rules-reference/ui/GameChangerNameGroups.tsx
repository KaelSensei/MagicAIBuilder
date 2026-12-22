/**
 * A deck's Game Changers by name, under the categories Wizards gave them (#2127): what the bracket
 * audit shows (I-48 slice 14), in the words of the Game Changers page.
 *
 * Rules reference context, `ui/`. Presentational. The caller passes the categories, so the list
 * never reaches a browser chunk the builder shares. The headings are `h5`: the audit's rows, where
 * the groups stand, are `h4`.
 *
 * @module rules-reference/ui/GameChangerNameGroups
 */
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { GameChangerCategory } from "@/modules/format-rules";
import {
  groupGameChangers,
  type GameChangerGroup,
} from "@/modules/rules-reference/domain/game-changer-groups";

/** The names to group, and the categories to group them under. */
export interface GameChangerNameGroupsProps {
  /** Distinct exact Oracle names, in display order. */
  readonly names: readonly string[];
  /** Wizards' categories, in Wizards' order. */
  readonly categories: readonly GameChangerCategory[];
}

/** One list item per category the names fall in; a name in none comes last, under "Other". */
export function GameChangerNameGroups({
  names,
  categories,
}: GameChangerNameGroupsProps) {
  return (
    <ul className="space-y-2">
      {groupGameChangers(names, (name) => name, categories).map((group) => (
        <NameGroup key={group.id} group={group} />
      ))}
    </ul>
  );
}

/** The count beside a category's name, quieter than the name. */
const COUNT_TAG = {
  n: (chunks: ReactNode) => (
    <span className="font-normal text-[var(--text-secondary)] tabular-nums">
      {chunks}
    </span>
  ),
};

function NameGroup({
  group: { id, cards },
}: {
  readonly group: GameChangerGroup<string>;
}) {
  const t = useTranslations("rules.categories");
  const headingId = useId();
  return (
    <li aria-labelledby={headingId}>
      <h5 id={headingId} className="font-medium text-[var(--text-primary)]">
        {t.rich(id, { count: cards.length, ...COUNT_TAG })}
      </h5>
      <ul className="space-y-0.5">
        {cards.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </li>
  );
}
