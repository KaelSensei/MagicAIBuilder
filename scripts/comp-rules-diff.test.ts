// @vitest-environment node
/**
 * The Comprehensive Rules import report (I-47 slice 1): what a new edition renumbers or rewords,
 * and which rule numbers the code cites that must move with it.
 */
import { describe, expect, it } from "vitest";
import {
  citedRules,
  diffEditions,
  normaliseRulesText,
} from "./comp-rules-diff.mjs";

const OLD = [
  "Magic: The Gathering Comprehensive Rules",
  "",
  "725.1. The monarch is a designation a player can have.",
  "726.1. The initiative is a designation a player can have.",
  "903.5e Commander games do not use sideboards.",
  "903.6. At the start of the game, each player puts their commander into the command zone.",
].join("\n");

const NEW = [
  "Magic: The Gathering Comprehensive Rules",
  "",
  "725.1. Some cards end the turn.",
  "726.1. The monarch is a designation a player can have.",
  "727.1. The initiative is a designation a player can have.",
  "903.5e Some cards have abilities that modify the rules for deck construction.",
  "903.5f Commander games do not use sideboards.",
  "903.6. At the start of the game, each player puts their commander into the command zone.",
].join("\n");

describe("normaliseRulesText", () => {
  it("drops Wizards' byte-order mark and turns CRLF into LF", () => {
    expect(normaliseRulesText("﻿Rules\r\n\r\n100.1. Text\r\n")).toBe(
      "Rules\n\n100.1. Text\n"
    );
  });
});

describe("diffEditions", () => {
  it("finds where a rule's exact text went, and the rules reworded in place", () => {
    const diff = diffEditions(OLD, NEW);

    expect(diff.moved).toEqual(
      new Map([
        ["725.1", "726.1"],
        ["726.1", "727.1"],
        ["903.5e", "903.5f"],
      ])
    );
    expect(diff.reworded).toEqual([]);
    expect(diff.added).toEqual(["727.1", "903.5f"]);
    expect(diff.removed).toEqual([]);
  });

  it("calls a rule reworded when its number stays and its text is nowhere else", () => {
    const diff = diffEditions(
      "100.1. A game has two players.",
      "100.1. A game has two or more players."
    );

    expect(diff.reworded).toEqual(["100.1"]);
    expect(diff.moved.size).toBe(0);
  });
});

describe("citedRules", () => {
  it("reads every number of a CR citation, lists included", () => {
    expect(
      citedRules(
        "only one at a time (CR 725.3, 726.3) and day (CR 731.1a or 731.2)"
      )
    ).toEqual(["725.3", "726.3", "731.1a", "731.2"]);
  });

  it("ignores numbers that are not cited as rules", () => {
    expect(citedRules("version 725.3 of the parser")).toEqual([]);
  });
});
