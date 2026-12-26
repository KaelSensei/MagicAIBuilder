/**
 * The page of one precon (`/precons/[deck]`, I-17 slice 2): a deck the
 * published catalogue does not hold is not found.
 * `next/navigation`'s `notFound` is replaced so the test can see it was called.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import PreconDeckPage, { generateMetadata } from "./page";

const UNKNOWN = {
  params: Promise.resolve({ locale: "en", deck: "no-such-deck" }),
};

describe("the page of one precon", () => {
  it("is not found for a deck the catalogue does not hold", async () => {
    await expect(PreconDeckPage(UNKNOWN)).rejects.toThrow("NOT_FOUND");
    await expect(generateMetadata(UNKNOWN)).rejects.toThrow("NOT_FOUND");
  });
});
