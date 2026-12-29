/** The edges of what the wanted list's routes accept (I-56 slice 1). */
import { describe, expect, it } from "vitest";
import {
  addSchema,
  cursorSchema,
  wantedItemIdSchema,
} from "./wanted-request-schemas";

describe("the id of an item", () => {
  it.each(["a", "cm5-x_9", "a".repeat(64)])("accepts %s", (id) => {
    expect(wantedItemIdSchema.safeParse(id).success).toBe(true);
  });
  it.each(["", "a".repeat(65), " a", "a ", "a/b"])("refuses %j", (id) => {
    expect(wantedItemIdSchema.safeParse(id).success).toBe(false);
  });
});

describe("the place a read starts after", () => {
  it.each([
    ["0", 0],
    ["1234", 1234],
    ["-50", -50],
    ["2147483647", 2_147_483_647],
  ])("reads %s", (sent, place) => {
    expect(cursorSchema.parse(sent)).toBe(place);
  });
  it.each(["", "2147483648", "-2147483648", "1.5", "x1", "1x"])(
    "refuses %j",
    (sent) => {
      expect(cursorSchema.safeParse(sent).success).toBe(false);
    }
  );
});

it("reads a printing's id in lower case, as Scryfall writes it", () => {
  const id = "409F9B88-F03E-40B6-9883-68C14C37C0DE";

  expect(addSchema.parse({ scryfallId: id }).scryfallId).toBe(id.toLowerCase());
});
