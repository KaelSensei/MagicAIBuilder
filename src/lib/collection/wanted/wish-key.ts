/**
 * When two items are the same wish, which a list holds once (I-56 slice 1).
 *
 * Collection context, domain, pure. The same wish is the same card, satisfied by the same copies: the
 * versions of the card, the finish, the language and the minimum condition. How many copies, how much
 * they matter and who may see them do not make another wish. So "any Sol Ring" and "this Sol Ring"
 * are two items, and "two more of any Sol Ring" is a change to the first.
 *
 * @module collection/wanted/wish-key
 */
import { versionOf, type WantedVersion } from "./wanted-item";
import type { NewWantedItem } from "./wanted-item-store";

/** The version in one text; a set code and a collector number hold no slash. */
function versionKey(version: WantedVersion): string {
  switch (version.kind) {
    case "anyPrinting":
      return "any";
    case "set":
      return `set/${version.setCode}`;
    case "exact":
      return `exact/${version.setCode}/${version.collectorNumber}`;
    default: {
      const unhandled: never = version;
      return unhandled;
    }
  }
}

/** @returns the text two items of one list share only when they are the same wish */
export function wishKeyOf(item: NewWantedItem): string {
  return [
    item.oracleId,
    versionKey(versionOf(item)),
    item.finish,
    item.language,
    item.minCondition,
  ].join("|");
}
