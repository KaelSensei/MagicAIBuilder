/**
 * The page of one precon line (`/precons/lines/[line]`, I-106 slice 2): a line
 * the published catalogue does not hold is not found.
 * `next/navigation`'s `notFound` is replaced so the test can see it was
 * called.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import PreconLinePage, { generateMetadata } from "./page";

const UNKNOWN = {
  params: Promise.resolve({ locale: "en", line: "no-such-line" }),
};

describe("the page of one precon line", () => {
  it("is not found for a line the catalogue does not hold", async () => {
    await expect(PreconLinePage(UNKNOWN)).rejects.toThrow("NOT_FOUND");
    await expect(generateMetadata(UNKNOWN)).rejects.toThrow("NOT_FOUND");
  });
});
