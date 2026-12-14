import { describe, expect, it } from "vitest";
import { commanderIdentityQuery } from "./owned-commander-query";

describe("commanderIdentityQuery (I-54 slice 17)", () => {
  it("asks for legal commanders of exactly the chosen colours", () => {
    expect(commanderIdentityQuery(["U", "B"])).toBe(
      "is:commander legal:commander id=UB"
    );
  });

  it("gives one query for one set of colours, whatever order they were chosen in", () => {
    expect(commanderIdentityQuery(["G", "W"])).toBe(
      commanderIdentityQuery(["W", "G"])
    );
  });

  it("asks for colourless commanders when only colourless is chosen", () => {
    expect(commanderIdentityQuery(["C"])).toBe(
      "is:commander legal:commander id=C"
    );
  });

  it("leaves colourless out beside a colour, as the deck builder does", () => {
    expect(commanderIdentityQuery(["C", "R"])).toBe(
      "is:commander legal:commander id=R"
    );
  });

  it("asks for colourless commanders when no colour is chosen", () => {
    expect(commanderIdentityQuery([])).toBe(
      "is:commander legal:commander id=C"
    );
  });
});
