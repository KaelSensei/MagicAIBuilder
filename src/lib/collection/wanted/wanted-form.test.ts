/** What the form of a wanted card accepts, and what it sends (I-56 slice 1). */
import { describe, expect, it } from "vitest";
import {
  changeBetween,
  fieldsOf,
  formPrintingOf,
  formValuesOf,
} from "./wanted-form";
import { WANTED_DEFAULTS, type WantedFields } from "./wanted-item";
import type { WantedRow } from "./wanted-list";

const ROW: WantedRow = {
  item: {
    ...WANTED_DEFAULTS,
    id: "item-1",
    oracleId: "oracle-ring",
    cardName: "Sol Ring",
    scryfallId: "printing-1",
    setCode: "cmm",
    collectorNumber: "396",
    position: -1,
  },
  facts: { state: "gone" },
};

describe("the form of a wanted card", () => {
  it("opens on what the item says, and gives it back", () => {
    const values = formValuesOf(ROW.item);

    expect(values).toEqual({ ...WANTED_DEFAULTS, quantity: "1" });
    expect(fieldsOf(values)).toEqual(WANTED_DEFAULTS);
    expect(formPrintingOf(ROW)).toEqual({
      scryfallId: "printing-1",
      cardName: "Sol Ring",
      setCode: "cmm",
      collectorNumber: "396",
      facts: { state: "gone" },
    });
  });

  it.each([
    ["1", 1],
    [" 12 ", 12],
    ["99", 99],
  ])("accepts %j copies", (quantity, count) => {
    const values = { ...formValuesOf(ROW.item), quantity };
    expect(fieldsOf(values)?.quantity).toBe(count);
  });

  it.each(["", "0", "100", "-2", "1.5", "2e1", "two", "3x", "x3"])(
    "refuses %j copies",
    (quantity) => {
      const values = { ...formValuesOf(ROW.item), quantity };
      expect(fieldsOf(values)).toBeNull();
    }
  );

  it.each([
    { quantity: 2 },
    { strictness: "exact" },
    { finish: "foil" },
    { language: "fr" },
    { minCondition: "LP" },
    { priority: "high" },
    { forGifts: false },
    { forTrade: true },
  ] satisfies Partial<WantedFields>[])(
    "sends only %j when it changed",
    (changed) => {
      const fields = { ...WANTED_DEFAULTS, ...changed };
      expect(changeBetween(ROW, fields, "printing-1")).toEqual({
        fields: changed,
      });
    }
  );

  it("sends another printing, and nothing when nothing changed", () => {
    expect(changeBetween(ROW, WANTED_DEFAULTS, "printing-2")).toEqual({
      scryfallId: "printing-2",
      fields: {},
    });
    expect(changeBetween(ROW, WANTED_DEFAULTS, "printing-1")).toBeNull();
  });
});
