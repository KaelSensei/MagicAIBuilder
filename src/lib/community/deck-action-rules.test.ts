import { describe, expect, it } from "vitest";

import {
  canSaveDeck,
  type DeckActionDecision,
  type DeckActionFacts,
} from "./deck-action-rules";

const OWNER = "owner-1";

const PUBLIC_DECK: DeckActionFacts = { ownerId: OWNER, isPublic: true };
const PRIVATE_DECK: DeckActionFacts = { ownerId: OWNER, isPublic: false };
const OWNERLESS_PUBLIC_DECK: DeckActionFacts = {
  ownerId: null,
  isPublic: true,
};
const OWNERLESS_PRIVATE_DECK: DeckActionFacts = {
  ownerId: null,
  isPublic: false,
};

const ALLOWED: DeckActionDecision = { allowed: true };
const HIDDEN: DeckActionDecision = { allowed: false, reason: "hidden" };

describe("canSaveDeck", () => {
  it.each([
    ["a public deck may be saved", PUBLIC_DECK, ALLOWED],
    ["a private deck is hidden", PRIVATE_DECK, HIDDEN],
    ["an ownerless public deck may be saved", OWNERLESS_PUBLIC_DECK, ALLOWED],
    ["an ownerless private deck is hidden", OWNERLESS_PRIVATE_DECK, HIDDEN],
  ])("%s", (_case, deck, expected) => {
    expect(canSaveDeck(deck)).toEqual(expected);
  });

  it("currently lets the owner bookmark their own public deck (pinned; see the COM-14 follow-up)", () => {
    // The save route never compared the saver to the owner; the rule reads no actor.
    expect(canSaveDeck(PUBLIC_DECK)).toEqual(ALLOWED);
  });
});
