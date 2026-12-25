"use client";
/**
 * One deck's value in one row of the comparison, with its label, its date and
 * its source in plain words (I-106 requirements 1.1 and 1.3).
 *
 * The table and the phone's cards both draw it, so a value reads the same in
 * both. It computes nothing; a missing value says why it is missing.
 *
 * @module precon/PreconComparisonCell
 */
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ManaSymbol } from "@/components/card/ManaSymbol";
import type {
  ComparisonRow,
  ComparisonRowKind,
  IdentityColour,
  PendingRowKind,
  RowCell,
} from "@/lib/deck/precon-comparison";
import { PreconBracketFloor } from "./PreconBracketFloor";
import { CALENDAR_DAY } from "./calendar-day";

interface PreconComparisonCellProps {
  readonly row: ComparisonRow;
  readonly deckId: string;
}

/** The value of `deckId` in `row`. */
export function PreconComparisonCell({
  row,
  deckId,
}: PreconComparisonCellProps) {
  const t = useTranslations("precon");
  switch (row.row) {
    case "colourIdentity":
      return (
        <CellBody row={row.row} cell={cellOf(row.cells, deckId)}>
          {(colours) => <ColourIdentity colours={colours} />}
        </CellBody>
      );
    case "sealedListSize":
      return (
        <CellBody row={row.row} cell={cellOf(row.cells, deckId)}>
          {(count) => t("cards", { count })}
        </CellBody>
      );
    case "bracketFloors":
      return (
        <CellBody row={row.row} cell={cellOf(row.cells, deckId)}>
          {(floors) => <PreconBracketFloor floors={floors} />}
        </CellBody>
      );
    case "playStyles":
    case "routes":
    case "pilotLoad":
    case "priceVsSealed":
    case "firstBundleCost":
      return <NotComputedYet />;
    default: {
      const unreachable: never = row;
      return unreachable;
    }
  }
}

function cellOf<V>(
  cells: readonly RowCell<V>[],
  deckId: string
): RowCell<V> | undefined {
  return cells.find((cell) => cell.deckId === deckId);
}

interface CellBodyProps<V> {
  /** The row the cell stands in; it names the value's source. */
  readonly row: Exclude<ComparisonRowKind, PendingRowKind>;
  readonly cell: RowCell<V> | undefined;
  readonly children: (value: V) => ReactNode;
}

function CellBody<V>({ row, cell, children }: CellBodyProps<V>) {
  const t = useTranslations("precon.comparison");
  const format = useFormatter();
  if (cell === undefined) return null;
  if (cell.label === "notComputedYet") return <NotComputedYet />;
  const source = t(`source.${row}`);
  if (cell.label === "unavailable") {
    return (
      <p className="text-[var(--text-secondary)]">
        {t("unavailable", { source })}
      </p>
    );
  }
  return (
    <>
      <div className="text-[var(--text-primary)]">{children(cell.value)}</div>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        {t("stamp", {
          label: t(`label.${cell.label}`),
          date: format.dateTime(new Date(cell.asOf), CALENDAR_DAY),
          source,
        })}
      </p>
    </>
  );
}

function NotComputedYet() {
  const t = useTranslations("precon.comparison");
  return <p className="text-[var(--text-secondary)]">{t("notComputedYet")}</p>;
}

/** The symbols and the colours' names: a colour is never told by its hue alone (WCAG 1.4.1). */
function ColourIdentity({
  colours,
}: {
  readonly colours: readonly IdentityColour[];
}) {
  const t = useTranslations("deck.stats.color");
  if (colours.length === 0) return t("C");
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {colours.map((color) => (
          <ManaSymbol key={color} token={{ kind: "color", color }} />
        ))}
      </span>
      {colours.map((colour) => t(colour)).join(", ")}
    </span>
  );
}
