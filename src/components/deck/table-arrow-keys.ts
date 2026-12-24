/**
 * The arrow keys of the deck's table (I-37 requirement 2.5): along a row, from
 * control to control, and along a column, from row to row.
 *
 * Deck building (ui), loaded with `DeckTableView`. Tab still reaches every control:
 * the table is a plain one, not an ARIA grid, so a screen reader keeps its own
 * table keys. The rule reads the page, which knows each cell's place, and
 * passes the cells and rows that hold nothing to press.
 *
 * @module deck/table-arrow-keys
 */

/** What the keyboard can stop on in a cell. */
const CONTROLS = ":is(button, select, summary):not(:disabled)";

/** How far a key goes: along the row, or along the column. */
const STEPS: ReadonlyMap<
  string,
  { readonly along: "row" | "column"; readonly by: 1 | -1 }
> = new Map([
  ["ArrowLeft", { along: "row", by: -1 }],
  ["ArrowRight", { along: "row", by: 1 }],
  ["ArrowUp", { along: "column", by: -1 }],
  ["ArrowDown", { along: "column", by: 1 }],
]);

function controlsIn(part: Element): readonly HTMLElement[] {
  return [...part.querySelectorAll<HTMLElement>(CONTROLS)];
}

/** The closest row that has a control in the same column, and that control. */
function controlInColumn(
  cell: HTMLTableCellElement,
  control: Element,
  by: 1 | -1
): HTMLElement | null {
  const rows = [...(cell.closest("table")?.rows ?? [])];
  const place = controlsIn(cell).findIndex((other) => other === control);
  let index = rows.findIndex((row) => row.contains(cell)) + by;
  for (; index in rows; index += by) {
    const other = rows[index]?.cells[cell.cellIndex];
    const controls = other ? controlsIn(other) : [];
    const reached = controls[place] ?? controls.at(-1);
    if (reached) return reached;
  }
  return null;
}

/**
 * The control an arrow key goes to.
 *
 * A category list keeps ↑ and ↓, which change its choice in every browser: ←
 * and → leave it.
 *
 * @param target - what has the focus
 * @param key - the key pressed, as `KeyboardEvent.key` names it
 * @returns the control to focus, or null when the key is not the table's to
 *   read or the table ends there
 */
export function controlAtArrow(
  target: Element,
  key: string
): HTMLElement | null {
  const step = STEPS.get(key);
  const control = target.closest(CONTROLS);
  const cell = control?.closest<HTMLTableCellElement>("td, th");
  if (!step || !control || !cell) return null;
  if (step.along === "column") {
    return control.matches("select")
      ? null
      : controlInColumn(cell, control, step.by);
  }
  const row = cell.closest("tr");
  const controls = row ? controlsIn(row) : [];
  return (
    controls[controls.findIndex((one) => one === control) + step.by] ?? null
  );
}
