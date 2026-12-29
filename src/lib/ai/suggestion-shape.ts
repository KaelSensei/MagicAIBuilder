/**
 * The fields a suggestion needs to be shown. The browser drops one without them; the server counts
 * it, so that the player is told (I-02 slice 4).
 *
 * AI copilot, pure.
 *
 * @module ai/suggestion-shape
 */
import { isRecordOrArray } from "@/lib/guards";

/** Whether a suggestion, unchecked until here, has every field the panel renders. */
export function isSuggestionData(value: unknown): boolean {
  if (!isRecordOrArray(value)) return false;
  const priority = value.priority;
  return (
    typeof value.name === "string" &&
    typeof value.reason === "string" &&
    typeof value.category === "string" &&
    (priority === "high" || priority === "medium" || priority === "low")
  );
}
