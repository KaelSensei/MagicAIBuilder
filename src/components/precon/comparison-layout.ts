/**
 * What the two layouts of the comparison, the table and the phone's cards,
 * are given: the same decks, rows and handlers.
 *
 * @module precon/comparison-layout
 */
import type { PreconColumn } from "@/lib/deck/precon-comparison";
import type { PreconDeckHeadProps } from "./PreconDeckHead";
import type { LineComparisonState } from "./use-line-comparison";

/** The props of `PreconComparisonTable` and `PreconComparisonCards`. */
export interface PreconComparisonLayoutProps {
  readonly state: LineComparisonState;
  /** How many decks, of which line, read when. */
  readonly caption: string;
  readonly headOf: (deck: PreconColumn) => PreconDeckHeadProps;
  readonly onRetry: () => void;
}
