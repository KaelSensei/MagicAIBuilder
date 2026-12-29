/** In which order a long plan is looked up (I-56 slice 2). */
import { describe, expect, it } from "vitest";
import type { AcquisitionPlanItem } from "@/lib/collection/acquisition-plan";
import {
  WANTED_DEFAULTS,
  type WantedItem,
} from "@/lib/collection/wanted/wanted-item";
import { readingOrder } from "./reading-order";

const line = (
  scryfallId: string,
  name = scryfallId,
  over: Partial<AcquisitionPlanItem> = {}
): AcquisitionPlanItem => ({
  scryfallId,
  name,
  requiredQuantity: 1,
  ownedQuantity: 0,
  acquireQuantity: 1,
  deferredQuantity: 0,
  price: null,
  decks: [],
  deferred: [],
  ...over,
});
const deferred = (scryfallId: string, mode: "proxy_now" | "buy_later") =>
  line(scryfallId, scryfallId, {
    acquireQuantity: 0,
    deferredQuantity: 1,
    deferred: [{ id: "deck", name: "Deck", quantity: 1, mode }],
  });
const item = (
  cardName: string,
  scryfallId: string,
  source: WantedItem["source"]
): WantedItem => ({
  ...WANTED_DEFAULTS,
  id: `item-${scryfallId}`,
  position: 0,
  oracleId: `oracle-${cardName}`,
  cardName,
  scryfallId,
  setCode: "cmm",
  collectorNumber: "1",
  source,
});
const order = (
  plan: readonly AcquisitionPlanItem[],
  list: readonly WantedItem[] = [],
  chosen: readonly string[] = []
) => {
  const { first, parts } = readingOrder(plan, list, {
    chosen: new Set(chosen),
    size: 2,
  });
  const ids = (lines: readonly AcquisitionPlanItem[]) =>
    lines.map(({ scryfallId }) => scryfallId);
  return { first: ids(first), parts: parts.map(ids) };
};

describe("the order a plan is looked up in", () => {
  it("cuts it in parts, without parting the lines of one card", () => {
    expect(
      order([line("a"), line("b"), line("c"), line("d1", "D"), line("d2", "D")])
    ).toEqual({
      first: [],
      parts: [
        ["a", "b"],
        ["c", "d1", "d2"],
      ],
    });
  });

  it("starts with every line of a card the plan put on the list, by either name of it", () => {
    expect(
      order(
        [line("other"), line("new-1", "fire"), line("new-2", "Fire // Ice")],
        [item("Fire // Ice", "old", "plan")]
      )
    ).toEqual({ first: ["new-1", "new-2"], parts: [["other"]] });
  });

  it("starts with every line of a card of which the player chose a printing", () => {
    expect(
      order([line("other"), line("a1", "A"), line("a2", "A")], [], ["a2"])
    ).toEqual({ first: ["a1", "a2"], parts: [["other"]] });
  });

  it("starts with a card of the player's only when the list tells all its printings", () => {
    expect(
      order(
        [line("known"), line("b1", "B"), line("b2", "B"), line("c1", "C")],
        [
          item("known", "known", "manual"),
          item("B", "b1", "manual"),
          item("C", "c2", "manual"),
        ]
      )
    ).toEqual({ first: ["known"], parts: [["b1", "b2"], ["c1"]] });
  });

  it("ends with the cards of which every missing copy is proxied", () => {
    expect(
      order([
        deferred("proxied", "proxy_now"),
        { ...deferred("later", "buy_later"), acquireQuantity: 1 },
        line("mixed-1", "Mixed"),
        { ...deferred("mixed-2", "proxy_now"), name: "Mixed" },
      ])
    ).toEqual({
      first: [],
      parts: [["later", "mixed-1", "mixed-2"], ["proxied"]],
    });
  });
});
