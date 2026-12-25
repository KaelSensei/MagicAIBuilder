/**
 * The answers of `/api/search/translate` as the search panel reads them: a
 * query with its deck context, a known error code, and nothing else.
 */
import { describe, expect, it } from "vitest";
import {
  readSearchAvailability,
  readSearchQueryResult,
} from "./natural-language-answer";

const CONTEXT = { format: "commander", colorIdentity: ["U", "G"] };

describe("readSearchAvailability", () => {
  it("offers the search only when the server says a provider is there", () => {
    expect(readSearchAvailability({ available: true })).toBe(true);
    for (const answer of [{ available: false }, { available: "yes" }, {}, null])
      expect(readSearchAvailability(answer)).toBe(false);
  });
});

describe("readSearchQueryResult", () => {
  it("reads the query and the deck context it was written for", () => {
    expect(
      readSearchQueryResult({ query: "t:instant", context: CONTEXT })
    ).toEqual({ ok: true, query: "t:instant", context: CONTEXT });
  });

  it.each([
    "unavailable",
    "rate_limited",
    "allowance_exhausted",
    "ai_spend_ceiling_reached",
    "invalid_description",
    "invalid_query",
    "failed",
  ])("reads the code %s, never a query beside it", (code) => {
    expect(readSearchQueryResult({ code, cards: ["Sol Ring"] })).toEqual({
      ok: false,
      code,
    });
  });

  it.each([
    ["no object", null],
    ["a code it does not know", { code: "teapot" }],
    ["a code that is no text", { code: 7 }],
    ["an empty query", { query: "", context: CONTEXT }],
    ["no context", { query: "t:instant" }],
    [
      "an unknown format",
      { query: "t:instant", context: { ...CONTEXT, format: "chess" } },
    ],
    [
      "a format that is no text",
      { query: "t:instant", context: { ...CONTEXT, format: 7 } },
    ],
    [
      "colours that are no list",
      { query: "t:instant", context: { ...CONTEXT, colorIdentity: "UG" } },
    ],
    [
      "a colour that is no text",
      { query: "t:instant", context: { ...CONTEXT, colorIdentity: ["U", 7] } },
    ],
  ])("reads a failure in %s", (_label, answer) => {
    expect(readSearchQueryResult(answer)).toEqual({
      ok: false,
      code: "failed",
    });
  });
});
