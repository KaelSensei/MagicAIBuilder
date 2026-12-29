/** The ticks of a preview, and what becomes of them in the next one (I-56 slice 2). */
import { describe, expect, it } from "vitest";
import { lineKeyOf, type PlanChoice } from "./plan-choice";
import { chosenLines, ticksOf, toggled } from "./ticked-lines";
import type { FillLine, FillPreview } from "./wanted-fill";

const add = (scryfallId: string, quantity = 1): PlanChoice => ({
  kind: "add",
  scryfallId,
  quantity,
});
const line = (choice: PlanChoice, isTicked = true): FillLine => ({
  choice,
  isTicked,
  onList: null,
  printing: {
    scryfallId: "printing",
    cardName: "Card",
    setCode: "cmm",
    collectorNumber: "1",
    facts: { state: "unknown" },
  },
  need: null,
});
const previewOf = (...lines: readonly FillLine[]): FillPreview => ({
  lines,
  listed: [],
  gone: [],
  left: 0,
});

describe("the ticks of a preview", () => {
  it("start as the preview says", () => {
    const preview = previewOf(line(add("a")), line(add("b"), false));
    const ticked = ticksOf(preview, null);
    expect(chosenLines({ preview, ticked })).toEqual([add("a")]);
  });

  it("keep what the player decided when a new preview replaces the one they saw", () => {
    const before = previewOf(line(add("a")), line(add("b"), false));
    let ticked = ticksOf(before, null);
    for (const choice of [add("a"), add("b")]) {
      ticked = toggled(ticked, lineKeyOf(choice));
    }
    const next = previewOf(
      line(add("a", 3)),
      line(add("b", 2), false),
      line(add("c")),
      line(add("d"), false),
      line({ kind: "remove", id: "a" }),
      line({ kind: "remove", id: "b" }, false)
    );

    expect(
      chosenLines({
        preview: next,
        ticked: ticksOf(next, { preview: before, ticked }),
      })
    ).toEqual([add("b", 2), add("c"), { kind: "remove", id: "a" }]);
  });

  it("leaves the ticks it is given as they were", () => {
    const ticked = new Set(["a"]);
    expect(toggled(ticked, "a")).toEqual(new Set());
    expect(toggled(ticked, "b")).toEqual(new Set(["a", "b"]));
    expect(ticked).toEqual(new Set(["a"]));
  });
});
