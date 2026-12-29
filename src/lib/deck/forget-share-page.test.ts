// @vitest-environment node
/** The tag purged for a deck's share page, and none for a deck without a link. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, revalidateTag } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), { deck: { findUnique } });
});
// `revalidateTag` needs Next's request store; outside a server it throws.
vi.mock(import("next/cache"), () => ({ revalidateTag }));

import { forgetSharePage } from "./forget-share-page";
import { shareLinkCacheTag } from "./share-link-cache";

beforeEach(() => {
  findUnique.mockReset();
  revalidateTag.mockReset();
});

describe("forgetting a deck's share page", () => {
  it("purges what is kept under the deck's link", async () => {
    findUnique.mockResolvedValue({ shareToken: "abc123def456" });

    await forgetSharePage("deck-1");

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "deck-1" },
      select: { shareToken: true },
    });
    expect(revalidateTag.mock.calls).toEqual([
      [shareLinkCacheTag("abc123def456")],
    ]);
  });

  it.each([
    ["has no link", { shareToken: null }],
    ["is gone", null],
  ])("purges nothing for a deck that %s", async (_what, deck) => {
    findUnique.mockResolvedValue(deck);

    await forgetSharePage("deck-1");

    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
