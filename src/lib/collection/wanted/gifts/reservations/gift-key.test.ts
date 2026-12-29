import { describe, expect, it } from "vitest";
import { isGiftKey, newGiftKey } from "./gift-key";

describe("a giver's key", () => {
  it("is 43 characters that need no escaping in an address, and never the same twice", () => {
    const keys = Array.from({ length: 200 }, newGiftKey);
    for (const key of keys) expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(keys.every(isGiftKey)).toBe(true);
    expect(new Set(keys).size).toBe(200);
    // Every character of base64url turns up, so none was dropped or left as it was.
    expect(new Set(keys.join("")).size).toBe(64);
  });

  it("is nothing else", () => {
    const key = newGiftKey();
    for (const other of [
      "",
      key.slice(1),
      `${key}A`,
      `${key.slice(1)}+`,
      `${key}\n`,
      null,
      undefined,
      42,
    ]) {
      expect(isGiftKey(other)).toBe(false);
    }
  });
});
