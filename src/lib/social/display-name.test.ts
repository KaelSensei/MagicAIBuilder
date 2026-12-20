/** The name a player is shown under in a link preview and on a deck image. */
import { describe, expect, it } from "vitest";

import { displayNameOf } from "./display-name";

describe("displayNameOf", () => {
  it.each([
    ["the name", { name: "Kael Sensei", username: "kael" }, "Kael Sensei"],
    [
      "the name without its outer spaces",
      { name: " Kael ", username: "kael" },
      "Kael",
    ],
    [
      "the username when the name is blank",
      { name: "   ", username: "kael" },
      "kael",
    ],
    [
      "the username when there is no name",
      { name: null, username: "kael" },
      "kael",
    ],
    ["nothing when there is neither", { name: " ", username: null }, null],
    ["nothing for a deck whose owner is gone", null, null],
  ])("gives %s", (_what, account, shown) => {
    expect(displayNameOf(account)).toBe(shown);
  });
});
