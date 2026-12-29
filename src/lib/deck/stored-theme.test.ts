/**
 * Reading a stored theme, and comparing two of them (I-102 slice 2). Pure
 * functions over untrusted JSON, so the cases are the shapes it can take.
 */
import { describe, expect, it } from "vitest";
import { readStoredTheme } from "./stored-theme";
import { themeKey } from "./theme-key";

const DRAGONS = {
  handles: [{ kind: "creatureType", value: "Dragon" }],
  match: "any",
  countBasics: false,
};

/** `DRAGONS` with one handle in place of its own. */
const withHandle = (handle: unknown) => ({ ...DRAGONS, handles: [handle] });

describe("readStoredTheme", () => {
  it("reads three handles of different kinds, in the owner's order", () => {
    const theme = {
      handles: [
        { kind: "firstLetter", value: "S", ignoreLeadingThe: true },
        { kind: "cardType", value: "Legendary" },
        { kind: "textWord", value: "Dragon" },
      ],
      match: "all",
      countBasics: true,
    };
    expect(readStoredTheme(theme)).toEqual({ kind: "theme", theme });
  });

  it("trims a value, and leaves out the keys this version does not know", () => {
    const stored = {
      ...withHandle({ kind: "nameWord", value: " Night ", anyPrinting: true }),
      showOnPublicPage: true,
    };
    expect(readStoredTheme(stored)).toEqual({
      kind: "theme",
      theme: { ...DRAGONS, handles: [{ kind: "nameWord", value: "Night" }] },
    });
  });

  it.each([
    [40, "theme"],
    [41, "unreadable"],
  ])("reads a value of %i characters as %s", (length, kind) => {
    const handle = { kind: "nameWord", value: "a".repeat(length) };
    expect(readStoredTheme(withHandle(handle)).kind).toBe(kind);
  });

  it.each([[null], [undefined]])(
    "reads %s as a deck without a theme",
    (raw) => {
      expect(readStoredTheme(raw)).toEqual({ kind: "none" });
    }
  );

  it.each([
    ["a text", "dragons"],
    ["a list", [DRAGONS]],
    ["no handles", { ...DRAGONS, handles: undefined }],
    ["an empty list of handles", { ...DRAGONS, handles: [] }],
    [
      "four handles",
      {
        ...DRAGONS,
        handles: Array.from({ length: 4 }, () => DRAGONS.handles[0]),
      },
    ],
    ["another way to match", { ...DRAGONS, match: "most" }],
    ["a handle that is a text", withHandle("Dragon")],
    [
      "a handle kind of a later version",
      withHandle({ kind: "artist", value: "Guay" }),
    ],
    [
      "a known handle beside one of a later version",
      {
        ...DRAGONS,
        handles: [...DRAGONS.handles, { kind: "artist", value: "Guay" }],
      },
    ],
    ["a blank value", withHandle({ kind: "nameWord", value: "  " })],
    ["a value that is a number", withHandle({ kind: "nameWord", value: 7 })],
    [
      "two letters as a first letter",
      withHandle({ kind: "firstLetter", value: "Sh" }),
    ],
    [
      "a character PostgreSQL refuses",
      withHandle({ kind: "nameWord", value: "a\u0000b" }),
    ],
    [
      "half of a character",
      withHandle({ kind: "firstLetter", value: "\ud83d" }),
    ],
  ])("reads %s as unreadable, without throwing", (_case, raw) => {
    expect(readStoredTheme(raw)).toEqual({ kind: "unreadable" });
  });
});

describe("themeKey", () => {
  it("is the same for one theme whose keys come in another order", () => {
    const fromDatabase = {
      match: "any",
      handles: [{ value: "Dragon", kind: "creatureType" }],
      countBasics: false,
    };
    expect(themeKey(fromDatabase)).toBe(themeKey(DRAGONS));
  });

  it.each([
    ["another value", withHandle({ kind: "creatureType", value: "Elf" })],
    ["another kind", withHandle({ kind: "nameWord", value: "Dragon" })],
    ["every handle instead of any", { ...DRAGONS, match: "all" }],
    ["basic lands counted", { ...DRAGONS, countBasics: true }],
    ["no theme", null],
  ])("tells a theme from %s", (_case, other) => {
    expect(themeKey(other)).not.toBe(themeKey(DRAGONS));
  });

  it("tells a first letter from the same letter after a leading The", () => {
    const letter = (ignoreLeadingThe: boolean) =>
      themeKey(
        withHandle({ kind: "firstLetter", value: "S", ignoreLeadingThe })
      );
    expect(letter(true)).not.toBe(letter(false));
  });

  it("reads a deck that never had a theme as one whose theme was removed", () => {
    expect(themeKey(undefined)).toBe(themeKey(null));
  });
});
