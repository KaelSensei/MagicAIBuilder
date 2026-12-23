/**
 * Which card of a stack stands over the others: the one under the pointer or
 * the focus, whichever came last, and the one whose actions are open before
 * both.
 */
import { describe, expect, it } from "vitest";
import {
  NO_RAISED_CARD,
  raisedCardId,
  raiseCard,
  type RaiseEvent,
} from "./raised-card";

/** The card raised once `events` have happened, in that order. */
function raisedAfter(...events: readonly RaiseEvent[]): string | null {
  return raisedCardId(events.reduce(raiseCard, NO_RAISED_CARD));
}

/** The card whose actions are open once `events` have happened. */
function openAfter(...events: readonly RaiseEvent[]): string | null {
  return events.reduce(raiseCard, NO_RAISED_CARD).open;
}

const over = (id: string): RaiseEvent => ({ type: "pointerOver", id });
const out = (id: string): RaiseEvent => ({ type: "pointerOut", id });
const focus = (id: string): RaiseEvent => ({ type: "focus", id });
const blur = (id: string): RaiseEvent => ({ type: "blur", id });
const toggle = (id: string): RaiseEvent => ({ type: "toggleActions", id });
const close: RaiseEvent = { type: "closeActions" };

describe("the raised card of a stack", () => {
  it("is none before the player points at one", () => {
    expect(raisedAfter()).toBeNull();
  });

  it("follows the pointer from card to card, and goes down when it leaves", () => {
    expect(raisedAfter(over("ring"))).toBe("ring");
    expect(raisedAfter(over("ring"), out("ring"), over("elf"))).toBe("elf");
    expect(raisedAfter(over("ring"), out("ring"))).toBeNull();
  });

  it("keeps the card the pointer is on when it hears late that it left another", () => {
    expect(raisedAfter(over("ring"), over("elf"), out("ring"))).toBe("elf");
  });

  it("follows the focus", () => {
    expect(raisedAfter(focus("ring"))).toBe("ring");
    expect(raisedAfter(focus("ring"), blur("ring"))).toBeNull();
    expect(raisedAfter(focus("ring"), blur("ring"), focus("elf"))).toBe("elf");
  });

  it("is the card of whichever moved last, the pointer or the focus", () => {
    expect(raisedAfter(focus("ring"), over("elf"))).toBe("elf");
    expect(raisedAfter(over("elf"), focus("ring"))).toBe("ring");
  });

  it("is the focused card again once the pointer leaves the stack", () => {
    expect(raisedAfter(focus("ring"), over("elf"), out("elf"))).toBe("ring");
  });

  it("stays under the pointer when the focus leaves another card", () => {
    expect(raisedAfter(focus("ring"), over("elf"), blur("ring"))).toBe("elf");
  });
});

describe("a card that leaves the stack", () => {
  const gone = (id: string): RaiseEvent => ({ type: "gone", id });

  it("takes its actions and its place with it, so the others can be raised", () => {
    const events = [focus("ring"), toggle("ring"), gone("ring")];

    expect(events.reduce(raiseCard, NO_RAISED_CARD)).toEqual(NO_RAISED_CARD);
    expect(raisedAfter(...events, over("elf"), out("elf"))).toBeNull();
  });

  it("leaves another card raised and its actions open", () => {
    expect(openAfter(focus("elf"), toggle("elf"), gone("ring"))).toBe("elf");
    expect(raisedAfter(focus("elf"), gone("ring"))).toBe("elf");
    expect(raisedAfter(focus("elf"), gone("ring"), over("a"), out("a"))).toBe(
      "elf"
    );
  });
});

describe("the open actions of a stack", () => {
  it("hold their card up while the pointer passes over others", () => {
    const events = [over("ring"), toggle("ring"), out("ring"), over("elf")];

    expect(raisedAfter(...events)).toBe("ring");
    expect(openAfter(...events)).toBe("ring");
  });

  it("close at a second press, and leave the card under the pointer up", () => {
    const events = [over("ring"), toggle("ring"), toggle("ring")];

    expect(openAfter(...events)).toBeNull();
    expect(raisedAfter(...events)).toBe("ring");
  });

  it("belong to one card at a time", () => {
    expect(openAfter(toggle("ring"), toggle("elf"))).toBe("elf");
  });

  it("close when asked, and the card goes down", () => {
    expect(openAfter(toggle("ring"), close)).toBeNull();
    expect(raisedAfter(toggle("ring"), close)).toBeNull();
  });

  it("close when the focus reaches another card, and stay open on their own", () => {
    expect(openAfter(toggle("ring"), focus("elf"))).toBeNull();
    expect(openAfter(toggle("ring"), focus("ring"))).toBe("ring");
  });
});
