/**
 * Fills the player's wanted list from what their decks miss, and refreshes it the same way (I-56
 * requirements 2.1 and 2.2).
 *
 * Collection context, application. A preview writes nothing. A confirmation reads the plan and weighs
 * it against the list again: it writes the lines chosen when they still say what the player saw, in
 * one go, and otherwise nothing. Sent twice, it changes nothing the second time.
 *
 * @module collection/wanted/fill/wanted-fill
 */
import type { AcquisitionPlanItem } from "@/lib/collection/acquisition-plan";
import type { PrintingFacts } from "@/lib/collection/wanted/printing-facts";
import type {
  WantedItem,
  WantedPrinting,
} from "@/lib/collection/wanted/wanted-item";
import type {
  HeldWantedItem,
  ListRewrite,
  WantedItemStore,
} from "@/lib/collection/wanted/wanted-item-store";
import type { WantedPrintings } from "@/lib/collection/wanted/wanted-printings";
import {
  choiceKeyOf,
  choiceOf,
  isMade,
  MAX_FILLED_LINES,
  type PlanChoice,
} from "./plan-choice";
import type { PlanDeck, PlanReader } from "./plan-reader";
import type { PlanNeed } from "./plan-wishes";
import { makePlanLookup, type LookedUpPlan } from "./plan-lookup";
import { weighPlan, type PlanChange } from "./weigh-plan";

/** How often a confirmation weighs the list again when others keep changing it. */
const MAX_ATTEMPTS = 5;

/** Which decks count: some of them, or null for all. */
interface CountedDecks {
  readonly deckIds: readonly string[] | null;
}

/** A preview, or the confirmation of the lines chosen in one. */
export type FillRequest = CountedDecks &
  (
    | { readonly mode: "preview" }
    | { readonly mode: "apply"; readonly chosen: readonly PlanChoice[] }
  );

/** One line of a preview. */
export interface FillLine {
  /** What confirms the line. */
  readonly choice: PlanChoice;
  /** Whether it is chosen until the player says otherwise. */
  readonly isTicked: boolean;
  /** The copies the list asks for now; null for a card it does not hold. */
  readonly onList: number | null;
  readonly printing: Omit<WantedPrinting, "oracleId"> & {
    readonly facts: PrintingFacts;
  };
  /** Null when no deck misses the card any more. */
  readonly need: PlanNeed | null;
}

/** What a confirmation would do. */
export interface FillPreview {
  /** At most `MAX_FILLED_LINES`. */
  readonly lines: readonly FillLine[];
  /** Cards the decks miss and the list asks for already; none of them changes. */
  readonly listed: readonly {
    readonly cardName: string;
    readonly onList: number;
    readonly needed: number;
  }[];
  /** The names of the cards whose printing Scryfall has on no paper. */
  readonly gone: readonly string[];
  /** The lines that wait for another time. */
  readonly left: number;
}

/** What a request came to. */
export type FillOutcome =
  | { readonly kind: "preview"; readonly preview: FillPreview }
  /** The plan or the list no longer says what the player confirmed: nothing was written. */
  | { readonly kind: "changed"; readonly preview: FillPreview }
  | {
      readonly kind: "filled";
      readonly added: number;
      readonly recounted: number;
      readonly removed: number;
    }
  | {
      readonly kind: "refused";
      /** `notFound`: one of the decks is not the player's. `unknown`: Scryfall gave no answer. */
      readonly why: "notFound" | "unknown" | "busy";
    };

/** The use cases. */
export interface WantedFill {
  /** @returns the player's decks, to choose from */
  readonly decks: (userId: string) => Promise<readonly PlanDeck[]>;
  readonly fill: (userId: string, request: FillRequest) => Promise<FillOutcome>;
}

/** What the use cases need. */
export interface WantedFillPorts {
  readonly store: Pick<WantedItemStore, "held" | "rewrite">;
  readonly printings: WantedPrintings;
  readonly plan: PlanReader;
}

/** A plan looked up, to weigh against the list as often as it takes. */
interface ReadyPlan extends LookedUpPlan {
  readonly isWholePlan: boolean;
}

/** Scryfall writes its ids in lower case, and the list compares them. */
const inLowerCase = (item: AcquisitionPlanItem): AcquisitionPlanItem => ({
  ...item,
  scryfallId: item.scryfallId.toLowerCase(),
});

const itemsOf = (held: readonly HeldWantedItem[]): readonly WantedItem[] =>
  held.map(({ item }) => item);

function rewriteOf(changes: readonly PlanChange[]): ListRewrite {
  const versionOf = ({ item, version }: HeldWantedItem) => ({
    id: item.id,
    version,
  });
  return {
    add: changes.flatMap((to) => (to.kind === "add" ? [to.wish] : [])),
    recount: changes.flatMap((to) =>
      to.kind === "recount"
        ? [{ ...versionOf(to.held), quantity: to.need.quantity }]
        : []
    ),
    remove: changes.flatMap((to) =>
      to.kind === "remove" ? [versionOf(to.held)] : []
    ),
  };
}

function filled(chosen: readonly PlanChoice[]): FillOutcome {
  const count = (kind: PlanChoice["kind"]) =>
    chosen.filter((choice) => choice.kind === kind).length;
  return {
    kind: "filled",
    added: count("add"),
    recounted: count("recount"),
    removed: count("remove"),
  };
}

/** What confirming would do to the list, with the facts of the lines shown. */
async function previewOf(
  printings: WantedPrintings,
  ready: ReadyPlan,
  held: readonly HeldWantedItem[]
): Promise<FillPreview> {
  const { changes, listed } = weighPlan({ ...ready, held });
  const shown = changes.slice(0, MAX_FILLED_LINES);
  const printingOf = (change: PlanChange) =>
    change.kind === "add" ? change.wish : change.held.item;
  const readingOf = await printings.read(
    shown.map((change) => printingOf(change).scryfallId)
  );
  return {
    lines: shown.map((change) => {
      const { cardName, collectorNumber, scryfallId, setCode } =
        printingOf(change);
      return {
        choice: choiceOf(change),
        // A card the player proxies is theirs to add, or to take off.
        isTicked: !change.need?.isProxied,
        onList: change.kind === "add" ? null : change.held.item.quantity,
        printing: {
          scryfallId,
          cardName,
          setCode,
          collectorNumber,
          facts: readingOf(scryfallId).facts,
        },
        need: change.need,
      };
    }),
    listed: listed.map(({ item, need }) => ({
      cardName: item.cardName,
      onList: item.quantity,
      needed: need.quantity,
    })),
    gone: ready.gone,
    left: ready.unread + changes.length - shown.length,
  };
}

export function makeWantedFill({
  store,
  printings,
  plan,
}: WantedFillPorts): WantedFill {
  const lookUp = makePlanLookup(printings);

  /** Writes the lines chosen, against the list as it is now, again when it moved meanwhile. */
  async function apply(
    userId: string,
    ready: ReadyPlan,
    chosen: readonly PlanChoice[]
  ): Promise<FillOutcome> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const held = await store.held(userId);
      const { changes } = weighPlan({ ...ready, held });
      const offered = new Map(
        changes.map((change) => [choiceKeyOf(choiceOf(change)), change])
      );
      const waiting = chosen.filter((choice) => !isMade(choice, itemsOf(held)));
      const toMake = waiting.flatMap(
        (choice) => offered.get(choiceKeyOf(choice)) ?? []
      );
      if (toMake.length < waiting.length) {
        return {
          kind: "changed",
          preview: await previewOf(printings, ready, held),
        };
      }
      const isWritten =
        toMake.length === 0 ||
        (await store.rewrite(userId, rewriteOf(toMake))) === "written";
      if (isWritten) return filled(chosen);
    }
    return { kind: "refused", why: "busy" };
  }

  return {
    decks: plan.decks,

    async fill(userId, request) {
      const { deckIds } = request;
      const missing = await plan.missing(userId, deckIds);
      if (missing === null) return { kind: "refused", why: "notFound" };

      const held = await store.held(userId);
      const chosen = request.mode === "apply" ? request.chosen : [];
      const isWholePlan = deckIds === null;
      const found = await lookUp(missing.map(inLowerCase), {
        held,
        chosen,
        isWholePlan,
      });
      if (found === "unknown") return { kind: "refused", why: "unknown" };

      const ready = { ...found, isWholePlan };
      return request.mode === "apply"
        ? apply(userId, ready, chosen)
        : { kind: "preview", preview: await previewOf(printings, ready, held) };
    },
  };
}
