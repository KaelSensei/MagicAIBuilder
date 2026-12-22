/**
 * The Commander rules the bracket audit reads from `GET /api/rules/commander`: the newest
 * announcement, and the category Wizards gives each Game Changer (I-48 slices 5 and 14).
 *
 * Deck building (ui). It imports types only from the format-rules context: the builder already
 * loads that entry point, so a value taken from it lands in the builder's first load, over its
 * budget, even from the audit's own chunk. The audit's blocks share one request.
 *
 * @module deck/use-commander-rules
 */
import { useQuery } from "@tanstack/react-query";
import type {
  CommanderAnnouncement,
  GameChangerCategory,
} from "@/modules/format-rules";

/** What the route answers. */
export interface CommanderRules extends Pick<
  CommanderAnnouncement,
  "date" | "changes"
> {
  /**
   * Wizards' categories, in Wizards' order. Absent from an answer the browser kept from before
   * the route sent them: it keeps one for five minutes.
   */
  readonly gameChangerCategories?: readonly GameChangerCategory[];
}

async function fetchCommanderRules(): Promise<CommanderRules> {
  const response = await fetch("/api/rules/commander");
  if (!response.ok) {
    throw new Error(`Commander rules read failed (${response.status})`);
  }
  return response.json();
}

/**
 * Reads the rules once for every block of the audit.
 *
 * @param enabled - false asks for nothing: the block has no card the rules concern
 * @returns the rules; `undefined` while they load and when they cannot be read, which the audit
 *   stands without
 */
export function useCommanderRules(
  enabled: boolean
): CommanderRules | undefined {
  const { data } = useQuery({
    queryKey: ["commander-rules"],
    queryFn: fetchCommanderRules,
    enabled,
    retry: false,
  });
  return data;
}
