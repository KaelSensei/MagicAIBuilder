import { describe, expect, it } from "vitest";
import { isMissingTable, isUniqueViolation } from "./prisma-errors";

describe("isUniqueViolation", () => {
  it("recognises a rejection carrying Prisma's unique-constraint code", () => {
    const error = Object.assign(new Error("Unique constraint failed"), {
      code: "P2002",
    });

    expect(isUniqueViolation(error)).toBe(true);
  });

  it("recognises a plain object with the code, as the in-memory fakes throw", () => {
    expect(isUniqueViolation({ code: "P2002" })).toBe(true);
  });

  it("rejects another Prisma error code, such as a missing record", () => {
    expect(isUniqueViolation({ code: "P2025" })).toBe(false);
  });

  it("rejects an error without a code", () => {
    expect(isUniqueViolation(new Error("connection reset"))).toBe(false);
  });

  it.each([null, undefined, "P2002", 2002])(
    "rejects a rejection reason that is not an object: %s",
    (reason) => {
      expect(isUniqueViolation(reason)).toBe(false);
    }
  );
});

describe("isMissingTable", () => {
  it.each([
    ["a model's call", { code: "P2021" }],
    ["a raw statement", { code: "P2010", meta: { code: "42P01" } }],
  ])("recognises %s on a table that does not exist", (_call, error) => {
    expect(isMissingTable(error)).toBe(true);
  });

  it.each([
    [
      "another failure of a raw statement",
      { code: "P2010", meta: { code: "57014" } },
    ],
    ["a raw failure without details", { code: "P2010" }],
    [
      "PostgreSQL's code outside a raw failure",
      { code: "P1001", meta: { code: "42P01" } },
    ],
    ["a database that does not answer", { code: "P1001" }],
    ["no reason", undefined],
  ])("rejects %s", (_reason, error) => {
    expect(isMissingTable(error)).toBe(false);
  });
});
