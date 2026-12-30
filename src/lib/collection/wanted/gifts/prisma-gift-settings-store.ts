/**
 * Gift settings in PostgreSQL: the `WishlistSettings` rows (I-56 slice 3).
 *
 * Collection context, Prisma adapter of `gift-settings-store.ts`. Each write is one statement whose
 * `where` says what it expects, so two tabs, or a request sent twice, cannot leave a mix of both.
 *
 * Not responsible for a missing table: before its migration every call rejects.
 *
 * @module collection/wanted/gifts/prisma-gift-settings-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { GIFT_DEFAULTS, type GiftAudience } from "./gift-settings";
import type { GiftSettingsStore } from "./gift-settings-store";

const LINK: GiftAudience = "link";
const PRIVATE: GiftAudience = "private";

/** The rows whose gift page opens for whoever holds the link. */
export const SHARED_BY_LINK = {
  giftAudience: LINK,
} as const satisfies Prisma.WishlistSettingsWhereInput;

/** @param client - the application's Prisma client, or a test's */
export function prismaGiftSettingsStore(
  client: PrismaClient
): GiftSettingsStore {
  /** Makes sure the player has a row, without changing one they have. */
  const seed = (userId: string) =>
    client.wishlistSettings.createMany({
      data: [{ userId }],
      skipDuplicates: true,
    });

  return {
    async find(userId) {
      const row = await client.wishlistSettings.findUnique({
        where: { userId },
        select: { shareToken: true, showPrices: true },
      });
      return row
        ? { token: row.shareToken, showPrices: row.showPrices }
        : GIFT_DEFAULTS;
    },

    async open(userId, token) {
      await seed(userId);
      await client.wishlistSettings.updateMany({
        where: { userId, shareToken: null },
        data: { shareToken: token, giftAudience: LINK },
      });
    },

    async replace(userId, { current, next }) {
      await client.wishlistSettings.updateMany({
        where: { userId, shareToken: current },
        data: { shareToken: next },
      });
    },

    async close(userId) {
      await client.wishlistSettings.updateMany({
        where: { userId },
        data: { shareToken: null, giftAudience: PRIVATE },
      });
    },

    async setShowPrices(userId, showPrices) {
      await seed(userId);
      await client.wishlistSettings.updateMany({
        where: { userId },
        data: { showPrices },
      });
    },

    async clearReservations(userId, at) {
      await client.wishlistSettings.updateMany({
        where: { userId },
        data: { reservationRound: { increment: 1 }, reservationsResetAt: at },
      });
    },

    async behind(token) {
      const row = await client.wishlistSettings.findUnique({
        where: { shareToken: token, ...SHARED_BY_LINK },
        select: { userId: true, showPrices: true },
      });
      return row && { ownerId: row.userId, showPrices: row.showPrices };
    },
  };
}
