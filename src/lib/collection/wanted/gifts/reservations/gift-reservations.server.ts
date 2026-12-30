/**
 * Gift reservations as the application runs them: PostgreSQL behind the use cases.
 *
 * Collection context, composition, server only.
 *
 * @module collection/wanted/gifts/reservations/gift-reservations.server
 */
import "server-only";
import { prismaGiftSettingsStore } from "@/lib/collection/wanted/gifts/prisma-gift-settings-store";
import { prisma } from "@/lib/db/prisma";
import { makeGiftReservations } from "./gift-reservations";
import { prismaGiftReservationStore } from "./prisma-gift-reservation-store";

export const giftReservations = makeGiftReservations({
  settings: prismaGiftSettingsStore(prisma),
  store: prismaGiftReservationStore(prisma),
  now: () => new Date(),
});
