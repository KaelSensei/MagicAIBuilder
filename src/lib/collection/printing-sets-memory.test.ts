/** The sets this browser remembers from one visit to the next (I-06). */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  blockBrowserStorage,
  fillBrowserStorageQuota,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import type { PrintingSets } from "./collection-sets";
import {
  rememberedPrintingSets,
  rememberPrintingSets,
} from "./printing-sets-memory";

const KEY = "mab-printing-sets";
const HORIZONS = { code: "mh2", name: "Modern Horizons 2" };
const DOMINARIA = { code: "dom", name: "Dominaria" };
const READ: PrintingSets = new Map([
  ["ragavan", HORIZONS],
  ["counterspell", HORIZONS],
  ["opt", DOMINARIA],
  ["ghost", null],
]);

beforeEach(() => localStorage.clear());
afterEach(restoreBrowserStorage);

describe("the sets this browser remembers", () => {
  it("come back, except those the catalog did not know, which are asked for again", () => {
    rememberPrintingSets(READ, ["ragavan", "counterspell", "opt", "ghost"]);

    expect(rememberedPrintingSets()).toEqual(
      new Map([
        ["ragavan", HORIZONS],
        ["counterspell", HORIZONS],
        ["opt", DOMINARIA],
      ])
    );
  });

  it("are those of the printings still owned", () => {
    rememberPrintingSets(READ, ["opt", "unread"]);

    expect(rememberedPrintingSets()).toEqual(new Map([["opt", DOMINARIA]]));
  });

  it("are read past a broken entry", () => {
    localStorage.setItem(
      KEY,
      '{"bad":"Name","worse":["Name",7],"dom":["Dominaria","opt"]}'
    );

    expect(rememberedPrintingSets()).toEqual(new Map([["opt", DOMINARIA]]));
  });

  it.each([
    ["nothing", null],
    ["not JSON", "{"],
    ["not an object of lists", '["mh2"]'],
    ["a list that holds something else than text", '{"mh2":["Name",7]}'],
    ["a set without a name", '{"mh2":[]}'],
    ["a set that is not a list", '{"mh2":"Name"}'],
  ])("are none when the storage holds %s", (_, stored) => {
    if (stored !== null) localStorage.setItem(KEY, stored);
    expect(rememberedPrintingSets()).toEqual(new Map());
  });

  it("are none when the browser blocks its storage, or has no room left", () => {
    blockBrowserStorage();
    rememberPrintingSets(READ, ["opt"]);
    expect(rememberedPrintingSets()).toEqual(new Map());

    fillBrowserStorageQuota();
    expect(() => rememberPrintingSets(READ, ["opt"])).not.toThrow();
  });
});
