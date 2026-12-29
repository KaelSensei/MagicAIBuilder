/** The text the database compares to keep each wish once (I-56 slice 1). Stored: a change needs a migration. */
import { expect, it } from "vitest";
import { WANTED_DEFAULTS } from "./wanted-item";
import { wishKeyOf } from "./wish-key";

const RING = {
  ...WANTED_DEFAULTS,
  oracleId: "ring",
  cardName: "Sol Ring",
  scryfallId: "printing-1",
  setCode: "cmm",
  collectorNumber: "396",
};

it.each([
  ["anyPrinting", "ring|any|any|any|any"],
  ["set", "ring|set/cmm|any|any|any"],
  ["exact", "ring|exact/cmm/396|any|any|any"],
] as const)("writes the wish for %s", (strictness, key) => {
  expect(wishKeyOf({ ...RING, strictness })).toBe(key);
});
