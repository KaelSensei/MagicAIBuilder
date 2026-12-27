/**
 * A printing rule as it is stored and sent: one flat record, the columns of
 * `PrintingPreference` and the body of `PUT /api/user/printing-preference` (I-57
 * slice 4).
 *
 * Deck building, pure and safe in the browser. The chooser and the compiler read
 * a `PrintingRule`; this module goes from one to the other.
 *
 * @module printing/printing-preference
 */
import {
  DEFAULT_PRINTING_RULE,
  PLAIN_ORDERS,
  PREFERRED_FRAMES,
  PRINTING_EXCLUSIONS,
  type PreferredFrame,
  type PrintingExclusion,
  type PrintingOrder,
  type PrintingRule,
} from "./printing-rule";

/** The field that says whether each group is left out. */
export const EXCLUSION_FIELDS = {
  universesBeyond: "excludeUniversesBeyond",
  secretLair: "excludeSecretLair",
  theList: "excludeTheList",
  promo: "excludePromo",
} as const satisfies Readonly<Record<PrintingExclusion, string>>;

type ExclusionField = (typeof EXCLUSION_FIELDS)[PrintingExclusion];

/** A rule, flat. `frame` is null unless `order` is `frame`. */
export interface PrintingPreferenceFields extends Readonly<
  Record<ExclusionField, boolean>
> {
  readonly order: PrintingOrder["kind"];
  readonly frame: PreferredFrame | null;
  readonly ownedFirst: boolean;
}

/** The same record as a database row gives it: its words are plain text. */
export interface StoredPrintingPreference extends Omit<
  PrintingPreferenceFields,
  "order" | "frame"
> {
  readonly order: string;
  readonly frame: string | null;
}

/** What `GET` and `PUT /api/user/printing-preference` answer. */
export interface PrintingPreferenceAnswer {
  /** False while the player has saved none: `preference` is then the product's default. */
  readonly isSaved: boolean;
  readonly preference: PrintingPreferenceFields;
}

/** @returns the rule as a flat record */
export function preferenceOf(rule: PrintingRule): PrintingPreferenceFields {
  return {
    order: rule.order.kind,
    frame: rule.order.kind === "frame" ? rule.order.frame : null,
    excludeUniversesBeyond: rule.exclusions.has("universesBeyond"),
    excludeSecretLair: rule.exclusions.has("secretLair"),
    excludeTheList: rule.exclusions.has("theList"),
    excludePromo: rule.exclusions.has("promo"),
    ownedFirst: rule.ownedFirst,
  };
}

/** @returns the groups a flat record leaves out */
export function exclusionsOf(
  stored: Readonly<Record<ExclusionField, boolean>>
): readonly PrintingExclusion[] {
  return PRINTING_EXCLUSIONS.filter((group) => stored[EXCLUSION_FIELDS[group]]);
}

/**
 * Reads a flat record as a rule.
 *
 * @param stored - a parsed body, or a database row
 * @returns the rule; an order or a frame this version does not know, which a
 *   later one may have stored, gives the default order
 */
export function ruleOf(stored: StoredPrintingPreference): PrintingRule {
  return {
    order: orderOf(stored),
    exclusions: new Set(exclusionsOf(stored)),
    ownedFirst: stored.ownedFirst,
  };
}

function orderOf({
  order,
  frame,
}: Pick<StoredPrintingPreference, "order" | "frame">): PrintingOrder {
  const plain = PLAIN_ORDERS.find((kind) => kind === order);
  if (plain) return { kind: plain };
  const known = PREFERRED_FRAMES.find((name) => name === frame);
  return order === "frame" && known
    ? { kind: "frame", frame: known }
    : DEFAULT_PRINTING_RULE.order;
}
