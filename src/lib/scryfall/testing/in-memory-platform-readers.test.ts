/**
 * The in-memory platform readers pass the ports' shared contracts, so tests
 * that use them can be trusted (ADR 0005).
 *
 * @module scryfall/testing/in-memory-platform-readers.test
 */
import { describe, expect, it } from "vitest";
import {
  inMemoryPlatformCards,
  inMemoryPlatformSets,
} from "./in-memory-platform-readers";
import {
  PLATFORM_CARD_READER_CONTRACT,
  PLATFORM_SET_READER_CONTRACT,
} from "./platform-reader-contract";

describe("the in-memory card reader honours the PlatformCardReader contract", () => {
  it.each(PLATFORM_CARD_READER_CONTRACT)("$name", async ({ run }) => {
    await expect(
      run({
        holding: inMemoryPlatformCards,
        blockedFor: (blockedForMs) =>
          inMemoryPlatformCards([], { blockedForMs }),
      })
    ).resolves.toBeUndefined();
  });
});

describe("the in-memory set reader honours the PlatformSetReader contract", () => {
  it.each(PLATFORM_SET_READER_CONTRACT)("$name", async ({ run }) => {
    await expect(
      run({
        holding: inMemoryPlatformSets,
        blockedFor: (blockedForMs) =>
          inMemoryPlatformSets([], { blockedForMs }),
      })
    ).resolves.toBeUndefined();
  });
});
