/** Reading how long a rate-limited answer asks to wait, for the account settings. */
import { describe, expect, it } from "vitest";
import { minutesFrom, retryAfterSeconds } from "./retry-after";

const answer = (retryAfter?: string) =>
  new Response(null, {
    status: 429,
    headers: retryAfter === undefined ? {} : { "Retry-After": retryAfter },
  });

describe("retryAfterSeconds", () => {
  it("reads whole seconds", () => {
    expect(retryAfterSeconds(answer("61"))).toBe(61);
  });

  it.each([
    ["no header", undefined],
    ["zero", "0"],
    ["a date", "Wed, 21 Oct 2026 07:28:00 GMT"],
    ["a date ending with digits", "21 Oct 2026"],
    ["a number with a unit", "61s"],
  ])("does not know the delay from %s", (_name, header) => {
    expect(retryAfterSeconds(answer(header))).toBeNull();
  });
});

describe("minutesFrom", () => {
  it.each([
    [1, 1],
    [60, 1],
    [61, 2],
  ])("rounds %i s up to %i min", (seconds, minutes) => {
    expect(minutesFrom(seconds)).toBe(minutes);
  });
});
