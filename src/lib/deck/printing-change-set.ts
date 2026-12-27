/**
 * The rows a printing rule changes, planned on the server from the ids the page sent (I-57 slice 9,
 * requirement 4.3).
 *
 * Deck building, application, on an injected source. The page names rows and printings and nothing
 * else: the rule is asked again, and images, prices and reasons come from its answer. One line that
 * is no longer what the rule gives refuses them all, so the player never gets a part they did not
 * review.
 *
 * Not responsible for: writing (`change-set/change-set-use-cases.ts`) or the deck's version, which
 * makes the deck read here the one the rows are written on.
 *
 * @module deck/printing-change-set
 */
import type { PrintingResolution } from "@/lib/printing/resolve-printings";
import type { ReviewedDeck } from "./change-set/change-set-store";
import type { PlannedEdit } from "./change-set/change-set-use-cases";
import { reviewPrintings } from "./printing-review";
import type { PrintingOrderLine } from "./printing-review-answer";
import { printingColumns } from "./store-card-faces";

/**
 * Why nothing may be written. `items` are the cards concerned, by name, or by row id for a row the
 * deck does not hold.
 *
 * - `refused`: the rule no longer gives the printing reviewed;
 * - `noData`: Scryfall did not answer, so nobody can tell; it may be tried again.
 */
export interface PrintingRuleRefusal {
  readonly kind: "refused" | "noData";
  readonly items: readonly string[];
}

/** What the player's rule gives to cards, by name; null when they have no rule. */
export type DecidePrintings = (
  names: readonly string[]
) => Promise<ReadonlyMap<string, PrintingResolution> | null>;

/**
 * @param deck - the deck at the version reviewed
 * @param order - the checked lines, each row once
 * @param decide - the player's rule
 * @throws when the rule or the collection cannot be read
 */
export async function planPrintingRule(
  { cards }: Pick<ReviewedDeck, "cards">,
  order: readonly PrintingOrderLine[],
  decide: DecidePrintings
): Promise<PlannedEdit<PrintingRuleRefusal>> {
  const nameById = new Map(cards.map(({ id, name }) => [id, name]));
  const itemOf = ({ cardId }: PrintingOrderLine) =>
    nameById.get(cardId) ?? cardId;
  const names = new Set(order.map(itemOf));

  const decisions = await decide([...names]);
  if (decisions === null) return { kind: "refused", items: [...names] };
  const silent = [...names].filter(
    (name) => decisions.get(name)?.kind === "unavailable"
  );
  if (silent.length > 0) return { kind: "noData", items: silent };

  const { changes } = reviewPrintings(
    cards.filter(({ name }) => names.has(name)),
    decisions
  );
  const decisionByRow = new Map(
    changes.map(({ row, decision }) => [row.id, decision])
  );
  const refused = new Set<string>();
  const printingChanges = order.flatMap((line) => {
    const decision = decisionByRow.get(line.cardId);
    if (decision?.printing.id !== line.scryfallId) {
      refused.add(itemOf(line));
      return [];
    }
    const columns = printingColumns(decision.printing, decision.source);
    return [{ cardId: line.cardId, ...columns }];
  });
  return refused.size > 0
    ? { kind: "refused", items: [...refused] }
    : {
        kind: "ready",
        edit: {
          removeCardIds: [],
          quantityChanges: [],
          addCards: [],
          printingChanges,
        },
      };
}
