/**
 * The gift link and the gift page as the application runs them: PostgreSQL and Scryfall behind the
 * use cases.
 *
 * Collection context, composition, server only.
 *
 * @module collection/wanted/gifts/gifts.server
 */
import "server-only";
import { scryfallPrintings } from "@/lib/collection/wanted/scryfall-printings";
import { prisma } from "@/lib/db/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { newShareToken } from "@/lib/share-link";
import { makeGiftLink } from "./gift-link";
import { makeGiftPage } from "./gift-page";
import { makeGiftVisit } from "./gift-page-visit";
import { prismaGiftItems } from "./prisma-gift-items";
import { prismaGiftSettingsStore } from "./prisma-gift-settings-store";

const settings = prismaGiftSettingsStore(prisma);

/** The player's own gift link. */
export const giftLink = makeGiftLink({
  settings,
  newToken: newShareToken,
  now: () => new Date(),
});

/** The page a gift link opens, counted by address. */
export const visitGiftPage = makeGiftVisit({
  read: makeGiftPage({
    settings,
    items: prismaGiftItems(prisma),
    printings: scryfallPrintings,
  }),
  spend: (address) => checkRateLimit("gift-page", address),
});
