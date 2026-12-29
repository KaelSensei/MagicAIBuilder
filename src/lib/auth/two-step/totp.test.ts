/**
 * Pins the authenticator codes: the published vectors of RFC 6238, one step of
 * drift each way and no more, and what counts as a code.
 */
import { describe, expect, it } from "vitest";
import { acceptedStep, codeAt, isAppCode, stepAt } from "./totp";

/** RFC 6238 appendix B, the seed of the SHA-1 rows. */
const RFC_SECRET = Buffer.from("12345678901234567890", "ascii");

/**
 * RFC 6238 appendix B, SHA-1 rows: https://www.rfc-editor.org/rfc/rfc6238#appendix-B
 * (read 2026-12-28). The table prints eight digits; an app shows the last six
 * of them, since a code is a number modulo a power of ten.
 */
const RFC_VECTORS = [
  { seconds: 59, printed: "94287082" },
  { seconds: 1_111_111_109, printed: "07081804" },
  { seconds: 1_111_111_111, printed: "14050471" },
  { seconds: 1_234_567_890, printed: "89005924" },
  { seconds: 2_000_000_000, printed: "69279037" },
  { seconds: 20_000_000_000, printed: "65353130" },
] as const;

const at = (seconds: number) => new Date(seconds * 1000);

describe("the code of an authenticator app", () => {
  it.each(RFC_VECTORS)(
    "is the published one at $seconds seconds",
    ({ seconds, printed }) => {
      expect(codeAt(RFC_SECRET, stepAt(at(seconds)))).toBe(printed.slice(2));
    }
  );

  it("changes every 30 seconds", () => {
    expect(stepAt(at(29.999))).toBe(0);
    expect(stepAt(at(30))).toBe(1);
  });
});

describe("the step a code belongs to", () => {
  const now = at(1_234_567_890);
  const step = stepAt(now);

  it.each([-1, 0, 1])("is found %i step away", (drift) => {
    const code = codeAt(RFC_SECRET, step + drift);
    expect(acceptedStep(RFC_SECRET, code, now)).toBe(step + drift);
  });

  it.each([-2, 2])("is not looked for %i steps away", (drift) => {
    const code = codeAt(RFC_SECRET, step + drift);
    expect(acceptedStep(RFC_SECRET, code, now)).toBeNull();
  });

  it("is null for another account's code", () => {
    const code = codeAt(Buffer.from("another secret 20 by"), step);
    expect(acceptedStep(RFC_SECRET, code, now)).toBeNull();
  });

  it("is null for what is not six digits", () => {
    expect(acceptedStep(RFC_SECRET, "", now)).toBeNull();
    expect(acceptedStep(RFC_SECRET, "0059240", now)).toBeNull();
  });
});

describe("what an app code looks like", () => {
  it("is six digits", () => {
    expect(isAppCode("005924")).toBe(true);
  });

  it.each(["00592", "0059240", "00592a", "٠٠٥٩٢٤", "005924\n"])(
    "is not %j",
    (text) => {
      expect(isAppCode(text)).toBe(false);
    }
  );
});
