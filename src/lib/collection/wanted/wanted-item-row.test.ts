/** How a stored row reads as a wanted item, words of another version included (I-56 slice 1). */
import { describe, expect, it } from "vitest";
import { WANTED_DEFAULTS } from "./wanted-item";
import { wantedItemOf } from "./wanted-item-row";

const ROW = {
  id: "item-1",
  oracleId: "oracle-ring",
  cardName: "Sol Ring",
  scryfallId: "printing-1",
  setCode: "cmm",
  collectorNumber: "396",
  quantity: 2,
  strictness: "set",
  finish: "foil",
  language: "fr",
  minCondition: "LP",
  priority: "high",
  forGifts: false,
  forTrade: true,
  position: -3,
  source: "plan",
};

describe("a stored wanted item", () => {
  it("reads as it was written", () => {
    expect(wantedItemOf(ROW)).toEqual(ROW);
  });

  it("still opens with words this version does not know, and never turns wider", () => {
    const later = {
      strictness: "a later word",
      finish: "a later word",
      language: "a later word",
      minCondition: "a later word",
      priority: "a later word",
      source: "a later word",
    };

    expect(wantedItemOf({ ...ROW, ...later })).toEqual({
      ...ROW,
      strictness: "exact",
      finish: WANTED_DEFAULTS.finish,
      language: WANTED_DEFAULTS.language,
      minCondition: WANTED_DEFAULTS.minCondition,
      priority: WANTED_DEFAULTS.priority,
      // Nobody but the player may then change or remove it.
      source: "manual",
    });
  });
});
