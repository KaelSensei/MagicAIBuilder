"use client";
/**
 * A chart's drawing, or the same figures as a table: the player chooses (I-49
 * requirement 2.3).
 *
 * Deck building (ui). `ManaCurve` and `ColorDistribution` put their drawing
 * in it and hand it their figures. The choice is the chart's own and lasts
 * until the chart leaves the page. The table is small enough to load with its
 * charts, so showing it can neither wait nor fail.
 *
 * @module deck/ChartOrTable
 */
import { useId, useState, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";

/** One row of a chart's table. */
export interface ChartTableRow {
  /** What the row counts, as the drawing names it; one row each. */
  readonly heading: string;
  /** Its figures, in the order of the columns after the first. */
  readonly figures: readonly number[];
}

interface ChartTableProps {
  /** The id of the chart's title, which names the table too. */
  readonly titleId: string;
  /** The column headings, the row headings' own first. */
  readonly columns: readonly string[];
  readonly rows: readonly ChartTableRow[];
}

interface ChartOrTableProps extends ChartTableProps {
  /** The drawing. */
  readonly children: ReactNode;
}

/**
 * The drawing or its table, then the button that swaps them.
 *
 * The button stays mounted, so it keeps the keyboard's place, and adds the
 * chart's title to its name: a page shows several charts. It is 44 px high
 * for a finger (I-117 requirement 6.1).
 */
export function ChartOrTable({ children, ...table }: ChartOrTableProps) {
  const t = useTranslations("deck.chart");
  const buttonId = useId();
  const [asTable, setAsTable] = useState(false);
  return (
    <>
      {asTable ? <ChartTable {...table} /> : children}
      <button
        type="button"
        id={buttonId}
        aria-labelledby={`${buttonId} ${table.titleId}`}
        onClick={() => setAsTable((shown) => !shown)}
        className="mt-2 min-h-6 text-left text-xs text-[var(--accent-text)] underline underline-offset-2 hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
      >
        {t(asTable ? "showChart" : "showTable")}
      </button>
    </>
  );
}

/** The figures, a row each. Enlarged text can outgrow a phone: the table then scrolls by itself. */
function ChartTable({ titleId, columns, rows }: ChartTableProps) {
  const format = useFormatter();
  const [headingColumn, ...figureColumns] = columns;
  return (
    <div className="overflow-x-auto">
      <table
        aria-labelledby={titleId}
        className="w-full text-xs text-[var(--text-secondary)]"
      >
        <thead>
          <tr>
            <th scope="col" className="py-1 text-left font-normal">
              {headingColumn}
            </th>
            {figureColumns.map((column) => (
              <th
                key={column}
                scope="col"
                className="py-1 pl-2 text-right font-normal"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">
          {rows.map(({ heading, figures }) => (
            <tr key={heading}>
              <th scope="row" className="py-1 text-left font-normal">
                {heading}
              </th>
              {figureColumns.map((column, index) => (
                <td
                  key={column}
                  className="py-1 pl-2 text-right font-medium tabular-nums text-[var(--text-primary)]"
                >
                  {format.number(figures[index])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
