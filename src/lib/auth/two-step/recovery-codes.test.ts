/** Pins the recovery codes: how many, how long, how they are typed and what is stored. */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { newRecoveryCodes, recoveryCodeHash } from "./recovery-codes";

const CODE = "0123AB-CDEFGH-JKMNPQ-RSTVWX";

describe("a set of recovery codes", () => {
  it("has ten different codes of 120 bits, in groups a hand can copy", () => {
    const codes = newRecoveryCodes();
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) {
      expect(code).toMatch(
        /^[0-9A-HJKMNP-TV-Z]{6}(-[0-9A-HJKMNP-TV-Z]{6}){3}$/
      );
      expect(recoveryCodeHash(code)).not.toBeNull();
    }
  });
});

describe("what is stored of a recovery code", () => {
  it("is its SHA-256, without the hyphens", () => {
    const expected = createHash("sha256")
      .update("0123ABCDEFGHJKMNPQRSTVWX")
      .digest("hex");
    expect(recoveryCodeHash(CODE)).toBe(expected);
  });

  it.each([
    ["in small letters", "0123ab-cdefgh-jkmnpq-rstvwx"],
    ["with spaces", " 0123AB CDEFGH JKMNPQ RSTVWX "],
    ["with nothing between the groups", "0123ABCDEFGHJKMNPQRSTVWX"],
    [
      "with letters for the digits they look like",
      "OI23AB-CDEFGH-JKMNPQ-RSTVWX",
    ],
    ["with a small L for a one", "ol23ab-cdefgh-jkmnpq-rstvwx"],
  ])("is the same %s", (_how, typed) => {
    expect(recoveryCodeHash(typed)).toBe(recoveryCodeHash(CODE));
  });

  it.each([
    ["the code of an app", "123456"],
    ["a code cut short", CODE.slice(0, -1)],
    ["a code with one character too many", `${CODE}0`],
    ["a character no code uses", CODE.replace("A", "U")],
  ])("is nothing for %s", (_what, typed) => {
    expect(recoveryCodeHash(typed)).toBeNull();
  });
});
