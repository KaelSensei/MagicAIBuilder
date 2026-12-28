/** Pins how the keys are read, and that nothing repeats a value that is no key. */
import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { secretKeyFrom } from "./secret-box";
import { twoStepKeysFrom } from "./two-step-keys";

const aKeyText = () => randomBytes(32).toString("base64");

describe("the keys of the environment", () => {
  it("are the current one, and the one before it when it is given", () => {
    const [current, previous] = [aKeyText(), aKeyText()];
    const onMalformed = vi.fn();
    expect(twoStepKeysFrom({ TWO_STEP_KEY: current }, onMalformed)).toEqual({
      current: secretKeyFrom(current),
      previous: null,
    });
    const both = {
      TWO_STEP_KEY: ` ${current}\n`,
      TWO_STEP_KEY_PREVIOUS: previous,
    };
    expect(twoStepKeysFrom(both, onMalformed)).toEqual({
      current: secretKeyFrom(current),
      previous: secretKeyFrom(previous),
    });
    expect(onMalformed).not.toHaveBeenCalled();
  });

  it("are missing without a current key, silently", () => {
    const onMalformed = vi.fn();
    expect(twoStepKeysFrom({}, onMalformed)).toBeNull();
    expect(twoStepKeysFrom({ TWO_STEP_KEY: "" }, onMalformed)).toBeNull();
    const only = { TWO_STEP_KEY_PREVIOUS: aKeyText() };
    expect(twoStepKeysFrom(only, onMalformed)).toBeNull();
    expect(onMalformed).not.toHaveBeenCalled();
  });

  it("are missing when the current one is no key, and only its name is told", () => {
    const onMalformed = vi.fn();
    expect(
      twoStepKeysFrom({ TWO_STEP_KEY: "too short" }, onMalformed)
    ).toBeNull();
    expect(onMalformed.mock.calls).toEqual([["TWO_STEP_KEY"]]);
  });

  it("do without a previous one that is no key", () => {
    const onMalformed = vi.fn();
    const keys = twoStepKeysFrom(
      { TWO_STEP_KEY: aKeyText(), TWO_STEP_KEY_PREVIOUS: "nonsense" },
      onMalformed
    );
    expect(keys?.previous).toBeNull();
    expect(onMalformed.mock.calls).toEqual([["TWO_STEP_KEY_PREVIOUS"]]);
  });
});
