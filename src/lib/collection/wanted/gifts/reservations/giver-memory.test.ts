/** What a giver's browser remembers, and what it does when it may not (I-56 slice 4). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { newGiftKey } from "./gift-key";

const freshPage = async () => {
  vi.resetModules();
  return import("./giver-memory");
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(restoreBrowserStorage);

describe("the key of a browser", () => {
  it("is drawn once, and is still there when the page opens again", async () => {
    const page = await freshPage();
    expect(page.giftKey()).toBeNull();
    const key = page.ensureGiftKey();
    expect(page.ensureGiftKey()).toBe(key);
    expect(page.remembersGiftKey()).toBe(true);
    expect((await freshPage()).giftKey()).toBe(key);
  });

  it("holds for the page alone in a browser that keeps nothing, which it says", async () => {
    blockBrowserStorage();
    const page = await freshPage();
    const key = page.ensureGiftKey();
    expect(page.giftKey()).toBe(key);
    expect(page.remembersGiftKey()).toBe(false);
    expect((await freshPage()).giftKey()).toBeNull();
  });

  it("comes with a private link, but never in place of the browser's own", async () => {
    const page = await freshPage();
    const [first, second] = [newGiftKey(), newGiftKey()];
    page.keepGiftKey(first);
    page.keepGiftKey(second);
    expect(page.giftKey()).toBe(first);
  });

  it("is drawn anew over something that is no key", async () => {
    localStorage.setItem("mab-gift-key", "<script>");
    const page = await freshPage();
    expect(page.giftKey()).toBeNull();
    const key = page.ensureGiftKey();
    expect((await freshPage()).giftKey()).toBe(key);
  });

  it("is shown once", async () => {
    const page = await freshPage();
    expect(page.wasKeyShown()).toBe(false);
    page.noteKeyShown();
    expect((await freshPage()).wasKeyShown()).toBe(true);

    localStorage.clear();
    blockBrowserStorage();
    const forgetful = await freshPage();
    expect(forgetful.wasKeyShown()).toBe(false);
    forgetful.noteKeyShown();
    expect(forgetful.wasKeyShown()).toBe(true);
  });
});

it("remembers the page this tab shops from, and no other", async () => {
  const page = await freshPage();
  expect(page.isShoppingFrom("one")).toBe(false);
  page.noteShoppingFrom("one");
  expect(page.isShoppingFrom("one")).toBe(true);
  expect(page.isShoppingFrom("two")).toBe(false);
  expect(localStorage).toHaveLength(0);
});
