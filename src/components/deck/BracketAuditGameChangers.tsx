"use client";
/**
 * The deck's Game Changers in the bracket audit, under the category Wizards gives each one
 * (#2127, I-48 slice 14).
 *
 * Deck building (ui). The categories come with `GET /api/rules/commander`; while they load, and
 * when they cannot be read, the names stand in one plain list.
 *
 * @module deck/BracketAuditGameChangers
 */
import { GameChangerNameGroups } from "@/modules/rules-reference/ui/GameChangerNameGroups";
import { BracketAuditCardNames } from "./BracketAuditCardNames";
import { useCommanderRules } from "./use-commander-rules";

interface BracketAuditGameChangersProps {
  /** The distinct names of the deck's Game Changers, sorted. */
  readonly names: readonly string[];
}

/** Lists the names by category, or plainly without the categories. */
export function BracketAuditGameChangers({
  names,
}: BracketAuditGameChangersProps) {
  const hasGameChangers = names.length > 0;
  const categories = useCommanderRules(hasGameChangers)?.gameChangerCategories;
  return hasGameChangers && categories !== undefined ? (
    <GameChangerNameGroups names={names} categories={categories} />
  ) : (
    <BracketAuditCardNames names={names} />
  );
}
