"use client";
/**
 * Lazy entry to the bracket audit dialog (I-77 slice 2, I-71 slice 7).
 *
 * Deck building (ui). `BracketAuditButton` renders this slot instead of
 * `BracketAuditDialog`, so the `Modal` and the audit body arrive together, in
 * a chunk of their own that loads after the builder's (`perf-budgets.json`).
 *
 * @module deck/BracketAuditDialogSlot
 */
import dynamic from "next/dynamic";

/**
 * `BracketAuditDialog`, loaded on demand, with the same props.
 *
 * Until the chunk arrives the dialog renders nothing. A press made before
 * then is kept in the button's `open` state, and the dialog opens, with focus
 * inside, as soon as the chunk lands.
 */
export const BracketAuditDialogSlot = dynamic(
  () =>
    import("./BracketAuditDialog").then((module) => module.BracketAuditDialog),
  { loading: () => null }
);
