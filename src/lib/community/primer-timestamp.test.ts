/**
 * The `{t=12:30}` an author ends a primer heading with: what counts as one, and how the time
 * reads back on the page.
 */
import { describe, expect, it } from "vitest";
import {
  formatPrimerTimestamp,
  splitPrimerTimestamp,
} from "./primer-timestamp";

describe("splitPrimerTimestamp", () => {
  it.each<[string, string, number]>([
    ["Combo lines {t=12:30}", "Combo lines", 750],
    ["Combo lines{t=0:05}", "Combo lines", 5],
    ["Combo lines   {t=1:02:03}", "Combo lines", 3723],
    ["Long game {t=90:00}", "Long game", 5400],
    ["Start {t=0:00}", "Start", 0],
    ["Two marks {t=1:00} {t=2:00}", "Two marks {t=1:00}", 120],
  ])("reads the time at the end of %j", (heading, text, startSeconds) => {
    expect(splitPrimerTimestamp(heading)).toEqual({ text, startSeconds });
  });

  it.each([
    "Combo lines",
    "{t=12:30}",
    "  {t=12:30}",
    "Combo {t=12:30} lines",
    "Combo {t=12:60}",
    "Combo {t=1:60:00}",
    "Combo {t=12:5}",
    "Combo {t=1:2:03}",
    "Combo {t=750}",
    "Combo {t=1:00:00:00}",
    "Combo {t=1000:00}",
    "Combo {t= 12:30}",
    "Combo {t=12:30",
    "Combo t=12:30}",
    "Combo {t=}",
    "Combo {t=<b>1</b>}",
  ])("leaves %j as written", (heading) => {
    expect(splitPrimerTimestamp(heading)).toEqual({
      text: heading,
      startSeconds: null,
    });
  });
});

describe("formatPrimerTimestamp", () => {
  it.each([
    [0, "0:00"],
    [5, "0:05"],
    [750, "12:30"],
    [3599, "59:59"],
    [3600, "1:00:00"],
    [3723, "1:02:03"],
  ])("writes %i seconds as %s", (seconds, clock) => {
    expect(formatPrimerTimestamp(seconds)).toBe(clock);
  });
});
