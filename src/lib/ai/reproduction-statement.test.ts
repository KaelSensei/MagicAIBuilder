/**
 * The reproducibility statement (I-02 slice 5). A sampled model is named and
 * does not claim the same brief returns the same plan. A placeholder does.
 * A blank name is unstated, and is not reported as reproducible.
 */
import { describe, expect, it } from "vitest";
import {
  modelCallIdentity,
  readModelCallIdentity,
  reproductionStatement,
} from "./reproduction-statement";

describe("reproductionStatement", () => {
  it("names a sampled model and says the same brief would not produce the same plan", () => {
    expect(
      reproductionStatement(
        modelCallIdentity("anthropic", "claude-haiku-4-5")
      )
    ).toEqual({
      kind: "stated",
      provider: "Anthropic",
      model: "claude-haiku-4-5",
      sameBrief: "not-reproducible",
    });
  });

  it("states the placeholder as such, for the player's language to name, since no model was asked", () => {
    expect(reproductionStatement(modelCallIdentity("mock", "unused"))).toEqual({
      kind: "placeholder",
    });
  });

  it("states a call that only shares the placeholder's provider as a named call", () => {
    expect(
      reproductionStatement({
        provider: "MagicAIBuilder demo",
        model: "claude-haiku-4-5",
        sampled: true,
      })
    ).toEqual({
      kind: "stated",
      provider: "MagicAIBuilder demo",
      model: "claude-haiku-4-5",
      sameBrief: "not-reproducible",
    });
  });

  it("does not call a result reproducible when its provider is blank", () => {
    expect(
      reproductionStatement({ provider: "  ", model: "claude-haiku-4-5", sampled: false })
    ).toEqual({ kind: "unstated", missing: "provider" });
  });

  it("does not call a result reproducible when its model is blank", () => {
    expect(
      reproductionStatement({ provider: "OpenAI", model: "", sampled: false })
    ).toEqual({ kind: "unstated", missing: "model" });
  });
});

describe("readModelCallIdentity", () => {
  it("reads a complete identity and rejects a field that is not one", () => {
    expect(
      readModelCallIdentity({
        provider: "OpenAI",
        model: "gpt-4o-mini",
        sampled: true,
      })
    ).toEqual({ provider: "OpenAI", model: "gpt-4o-mini", sampled: true });
    expect(readModelCallIdentity({ provider: "OpenAI" })).toBeNull();
    expect(readModelCallIdentity(null)).toBeNull();
  });
});
