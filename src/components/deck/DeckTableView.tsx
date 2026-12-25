"use client";
/**
 * The Table view of the main deck (I-37 requirements 2.5 and 2.7): one line per
 * card under the deck's groups, with its figures side by side, its copies and
 * its category changed in place, and column headings that sort the deck.
 *
 * Deck building (ui), loaded on demand by `DeckTableViewSlot`. The groups, their
 * order, their folds and what the filter leaves of them are the editor's, and
 * the headings change the same sort as the toolbar.
 *
 * It fills the editor's scroll area and scrolls inside its own box, both ways:
 * a box that scrolls sideways only would keep the column headings from sticking
 * to the top. The page never scrolls sideways.
 *
 * @module deck/DeckTableView
 */
import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslations } from "next-intl";
import type { KeyboardEvent } from "react";
import { useShowsCollectionBadges } from "@/components/collection/DeckCardOwnershipBadge";
import { controlAtArrow } from "@/components/deck/table-arrow-keys";
import {
  isFigureColumn,
  tableColumns,
  type TableColumn,
} from "@/components/deck/table-columns";
import {
  DeckTableRow,
  type DeckTableCommands,
} from "@/components/deck/DeckTableRow";
import { DeckTableGroup } from "@/components/deck/DeckTableGroup";
import { cn } from "@/components/ui/utils";
import { useDeckSort, type DeckSort } from "@/hooks/useDeckSort";
import type { DeckFormat } from "@/lib/deck/formats";
import type { CardGroup, SortField } from "@/lib/deck/sort";
import type { RulebreakerAdmission } from "@/modules/format-rules";

/** What the editor hands to the view. */
export interface DeckTableViewProps extends DeckTableCommands {
  readonly deckId: string;
  readonly format: DeckFormat;
  readonly cardGroups: readonly CardGroup[];
  /** The cards outside the commander's colour identity (CR 903.5c). */
  readonly violationCardIds: ReadonlySet<string>;
  /** The off-identity cards a rulebreaker commander admits (CR 903.5e). */
  readonly admissions: ReadonlyMap<string, RulebreakerAdmission>;
}

/**
 * The scroll padding keeps a control reached with the keyboard clear of what
 * sticks: the headings above it and the name before it (WCAG 2.2 SC 2.4.11,
 * https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum, read 2026-12-22).
 */
const BOX_CLASS =
  "relative h-full min-h-48 overflow-auto overscroll-x-contain scroll-pt-14 scroll-pl-42 outline-offset-[-2px] [@media(pointer:coarse)]:scroll-pt-22";

/** Under a finger, every control is a 44 px target (I-117 requirement 6.1). */
const TABLE_CLASS =
  "w-full border-separate border-spacing-0 text-xs text-[var(--text-primary)] [@media(pointer:coarse)]:[&_:is(button,select,summary)]:min-h-11 [@media(pointer:coarse)]:[&_:is(button,summary)]:min-w-11";

const HEADING_CLASS =
  "sticky top-0 h-7 border-b border-[var(--border)] bg-[var(--background)] p-0 font-medium whitespace-nowrap text-[var(--text-secondary)] [@media(pointer:coarse)]:h-11";

/** A column's heading, whose button sorts the deck by it. */
function SortHeading({
  field,
  sort: { sortField, sortDirection, sortBy },
}: {
  readonly field: SortField;
  readonly sort: DeckSort;
}) {
  const t = useTranslations("builder.sort.fields");
  const isSorted = field === sortField;
  const isAscending = sortDirection === "asc";
  const Arrow = isAscending ? ChevronUp : ChevronDown;
  let ariaSort: "ascending" | "descending" | undefined;
  if (isSorted) ariaSort = isAscending ? "ascending" : "descending";
  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={cn(
        HEADING_CLASS,
        // The first column stays at the side too, over the others' headings.
        field === "name" ? "left-0 z-30" : "z-20"
      )}
    >
      <button
        type="button"
        onClick={() => sortBy(field)}
        className={cn(
          "flex h-full w-full items-center gap-0.5 px-2 outline-offset-[-2px] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]",
          isFigureColumn(field) && "justify-end",
          field === "quantity" && "justify-center",
          isSorted && "text-[var(--text-primary)]"
        )}
      >
        {t(field)}
        {isSorted && <Arrow className="h-3 w-3" aria-hidden="true" />}
      </button>
    </th>
  );
}

function TableHeadings({
  columns,
}: {
  readonly columns: readonly TableColumn[];
}) {
  const t = useTranslations("deck.table");
  const sort = useDeckSort();
  return (
    <thead>
      <tr>
        <SortHeading field="name" sort={sort} />
        {columns.map((column) => (
          <SortHeading key={column} field={column} sort={sort} />
        ))}
        <th scope="col" className={cn(HEADING_CLASS, "z-20")}>
          <span className="sr-only">{t("actions")}</span>
        </th>
      </tr>
    </thead>
  );
}

/** Moves the focus with the arrows; any other key, and any modifier, passes. */
function moveWithArrows(event: KeyboardEvent<HTMLElement>): void {
  const { target, key, altKey, ctrlKey, metaKey, shiftKey } = event;
  if (altKey || ctrlKey || metaKey || shiftKey) return;
  if (!(target instanceof Element)) return;
  const control = controlAtArrow(target, key);
  if (!control) return;
  event.preventDefault();
  // The page's own ↑ and ↓ mark a search result (`useKeyboardShortcuts`).
  event.stopPropagation();
  control.focus();
}

/** The main deck as a table; nothing when the filter keeps no card. */
export function DeckTableView({
  deckId,
  format,
  cardGroups,
  violationCardIds,
  admissions,
  ...commands
}: DeckTableViewProps) {
  const t = useTranslations("builder");
  const columns = tableColumns(useShowsCollectionBadges());
  if (cardGroups.length === 0) return null;
  return (
    <section
      aria-label={t("viewMode.tableView")}
      // The box scrolls, so the keyboard must reach it (axe rule
      // scrollable-region-focusable,
      // https://dequeuniversity.com/rules/axe/4.10/scrollable-region-focusable).
      tabIndex={0}
      className={BOX_CLASS}
    >
      {/* Not a control: it reads the keys of the controls inside the table, so
          it has no role of its own. */}
      <div role="none" onKeyDown={moveWithArrows}>
        <table className={TABLE_CLASS}>
          <caption className="sr-only">{t("tableView.caption")}</caption>
          <TableHeadings columns={columns} />
          {cardGroups.map((group) => (
            <DeckTableGroup
              key={group.key}
              deckId={deckId}
              group={group}
              columnCount={columns.length + 2}
            >
              {group.cards.map((card) => (
                <DeckTableRow
                  key={card.id}
                  card={card}
                  format={format}
                  columns={columns}
                  isViolation={violationCardIds.has(card.id)}
                  admission={admissions.get(card.id)}
                  {...commands}
                />
              ))}
            </DeckTableGroup>
          ))}
        </table>
      </div>
    </section>
  );
}
