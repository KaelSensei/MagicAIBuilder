/** The public's view of a row already read, once a moderator hid it. */
import { describe, expect, it } from "vitest";
import {
  isShownToOwnerAlone,
  publicAuthorOf,
  publicNameOf,
  publicVisibilityOf,
} from "./public-content";

const ANA = { name: "Ana", username: "ana", image: "ana.png" };
const PUBLIC = { isPublic: true, shareEnabled: true };

describe("a hidden profile", () => {
  it("leaves no name, username or picture", () => {
    const hidden = { ...ANA, moderationState: "hidden" };
    expect(publicAuthorOf(hidden)).toEqual({
      name: null,
      username: null,
      image: null,
    });
    expect(publicNameOf(hidden)).toEqual({ name: null, username: null });
  });

  it("is itself while visible, without its state", () => {
    const visible = { ...ANA, moderationState: "visible" };
    expect(publicAuthorOf(visible)).toEqual(ANA);
    expect(publicNameOf(visible)).toEqual({ name: "Ana", username: "ana" });
  });
});

describe("a deck's two switches", () => {
  it.each([
    [{ ...PUBLIC, moderationState: "visible" }, PUBLIC],
    [
      { ...PUBLIC, moderationState: "hidden" },
      { isPublic: false, shareEnabled: false },
    ],
    [
      { isPublic: false, shareEnabled: true, moderationState: "visible" },
      { isPublic: false, shareEnabled: true },
    ],
  ])("%o read as %o", (deck, visibility) => {
    expect(publicVisibilityOf(deck)).toEqual(visibility);
  });
});

it.each([
  [{ isPublic: true, moderationState: "visible" }, false],
  [{ isPublic: false, moderationState: "visible" }, true],
  [{ isPublic: true, moderationState: "hidden" }, true],
  [{ name: "A public view, without the two columns" }, false],
])("%o is shown to its owner alone: %s", (deck, alone) => {
  expect(isShownToOwnerAlone(deck)).toBe(alone);
});
