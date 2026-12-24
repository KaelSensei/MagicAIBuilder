/**
 * The code of the Stacks and Text views of a deck someone else built, each in a
 * chunk of its own (I-71 slice 7): most readers only see the list, and both
 * pages have a first-load budget (`perf-budgets.json`).
 *
 * Deck building (ui). `ReadOnlyDeckList` renders them once they are chosen.
 *
 * @module deck/reader-views
 */
import { onDemandPart } from "@/lib/async/on-demand-part";

/** The deck in columns of overlapped cards. */
export const readerStacksCode = onDemandPart("ReaderStacksView", () =>
  import("./ReaderStacksView").then((module) => module.ReaderStacksView)
);

/** The deck in columns of names. */
export const readerTextCode = onDemandPart("ReaderTextView", () =>
  import("./ReaderTextView").then((module) => module.ReaderTextView)
);
