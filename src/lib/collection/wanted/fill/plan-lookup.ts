/**
 * Finds which printing each line of a plan is, as far as one preview needs (I-56 slice 2).
 *
 * Collection context, application. A deck keeps a printing's Scryfall id alone, and a wish also needs
 * its card, set and number. The list tells those it holds; the catalogue is asked for the others, a
 * part at a time, until there are as many changes as one preview shows.
 *
 * @module collection/wanted/fill/plan-lookup
 */
import type { AcquisitionPlanItem } from "@/lib/collection/acquisition-plan";
import type { WantedPrinting } from "@/lib/collection/wanted/wanted-item";
import type { HeldWantedItem } from "@/lib/collection/wanted/wanted-item-store";
import type {
  NoPrinting,
  WantedPrintings,
} from "@/lib/collection/wanted/wanted-printings";
import { SCRYFALL_ID_PATTERN } from "@/lib/scryfall/scryfall-id";
import { MAX_FILLED_LINES, type PlanChoice } from "./plan-choice";
import { planWishes, type PlanWish, type PrintedPlanItem } from "./plan-wishes";
import { readingOrder } from "./reading-order";
import { weighPlan } from "./weigh-plan";

/** The part of a plan that was looked up. */
export interface LookedUpPlan {
  readonly wishes: readonly PlanWish[];
  /** The names of the cards whose printing is on no paper, or is none. */
  readonly gone: readonly string[];
  /** The lines not looked up: there are changes enough without them. */
  readonly unread: number;
}

/** What tells how far to look. */
export interface LookupScope {
  readonly held: readonly HeldWantedItem[];
  readonly chosen: readonly PlanChoice[];
  readonly isWholePlan: boolean;
}

/** @returns the plan, or `unknown` when Scryfall gave no answer for one of its cards */
export type PlanLookup = (
  plan: readonly AcquisitionPlanItem[],
  scope: LookupScope
) => Promise<LookedUpPlan | "unknown">;

/** Tells the printing of some lines, each of which the list may know. */
async function readPrintings(
  { read }: WantedPrintings,
  items: readonly AcquisitionPlanItem[],
  known: ReadonlyMap<string, WantedPrinting>
): Promise<(id: string) => WantedPrinting | NoPrinting> {
  const ids = items.map(({ scryfallId }) => scryfallId);
  // One id of another shape makes Scryfall refuse the whole request. Old decks may hold some.
  const readable = ids.filter(
    (id) => !known.has(id) && SCRYFALL_ID_PATTERN.test(id)
  );
  const readingOf = await read(readable);
  const asked = new Set(readable);
  return (id) => {
    const printing = known.get(id);
    if (printing) return printing;
    if (!asked.has(id)) return "gone";
    const reading = readingOf(id);
    return "printing" in reading ? reading.printing : reading.facts.state;
  };
}

/** Only the columns of the printing: an item says more, which is not the plan's. */
const printingOf = ({ item }: HeldWantedItem): WantedPrinting => ({
  oracleId: item.oracleId,
  cardName: item.cardName,
  scryfallId: item.scryfallId,
  setCode: item.setCode,
  collectorNumber: item.collectorNumber,
});

/** @param printings - the catalogue */
export const makePlanLookup =
  (printings: WantedPrintings): PlanLookup =>
  async (plan, { held, chosen, isWholePlan }) => {
    const known = new Map(
      held.map((mine) => [mine.item.scryfallId, printingOf(mine)])
    );
    const { first, parts } = readingOrder(
      plan,
      held.map(({ item }) => item),
      {
        chosen: new Set(
          chosen.flatMap((choice) =>
            choice.kind === "add" ? [choice.scryfallId] : []
          )
        ),
        size: MAX_FILLED_LINES,
      }
    );
    const printed: PrintedPlanItem[] = [];
    const gone: string[] = [];
    let wishes: readonly PlanWish[] = [];
    let unread = plan.length;

    for (const [nth, part] of [first, ...parts].entries()) {
      const { changes } = weighPlan({ wishes, held, isWholePlan });
      if (nth > 0 && changes.length >= MAX_FILLED_LINES) break;
      const printingAt = await readPrintings(printings, part, known);
      for (const item of part) {
        const printing = printingAt(item.scryfallId);
        if (printing === "unknown") return "unknown";
        if (printing === "gone") gone.push(item.name);
        else printed.push({ item, printing });
      }
      unread -= part.length;
      wishes = planWishes(printed);
    }
    return { wishes, gone, unread };
  };
