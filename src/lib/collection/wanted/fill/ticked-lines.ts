/**
 * Which lines of a preview the player keeps (I-56 slice 2).
 *
 * Collection context, pure, browser side.
 *
 * @module collection/wanted/fill/ticked-lines
 */
import { lineKeyOf, type PlanChoice } from "./plan-choice";
import type { FillPreview } from "./wanted-fill";

/** The lines ticked, by `lineKeyOf`. */
export type TickedLines = ReadonlySet<string>;

/** A preview, and what the player ticks of it. */
export interface TickedPreview {
  readonly preview: FillPreview;
  readonly ticked: TickedLines;
}

/**
 * The ticks of a preview that has just come. What the player decided of a line in the one before it
 * holds, so that a line they left out does not come back ticked.
 *
 * @param before - the preview it replaces under the player's eyes, or null
 */
export function ticksOf(
  { lines }: FillPreview,
  before: TickedPreview | null
): TickedLines {
  const seen = new Set(
    before?.preview.lines.map(({ choice }) => lineKeyOf(choice))
  );
  return new Set(
    lines
      .filter(({ choice, isTicked }) => {
        const key = lineKeyOf(choice);
        return seen.has(key) ? before?.ticked.has(key) : isTicked;
      })
      .map(({ choice }) => lineKeyOf(choice))
  );
}

/** Ticks a line, or takes its tick away. */
export function toggled(ticked: TickedLines, key: string): TickedLines {
  const next = new Set(ticked);
  if (!next.delete(key)) next.add(key);
  return next;
}

/** @returns the lines to confirm */
export const chosenLines = ({
  preview,
  ticked,
}: TickedPreview): readonly PlanChoice[] =>
  preview.lines
    .map(({ choice }) => choice)
    .filter((choice) => ticked.has(lineKeyOf(choice)));
