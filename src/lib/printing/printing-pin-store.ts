/**
 * Where a player's pinned printings are kept: one `PrintingPin` row per account and card (I-57
 * slice 11).
 *
 * Deck building, Prisma adapter. Every query is keyed by the account's id, as `requireAuth` resolved
 * it. Before the migration that creates the table, a player has no pin: adding a card and the
 * settings page go on as before the feature.
 *
 * @module printing/printing-pin-store
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { MAX_PRINTING_PINS, type StoredPin } from "./printing-pin";

/** @returns the player's pins by card name; none while the table does not exist */
export async function readPins(userId: string): Promise<readonly StoredPin[]> {
  try {
    return await prisma.printingPin.findMany({
      where: { userId },
      select: {
        cardName: true,
        scryfallId: true,
        setCode: true,
        collectorNumber: true,
      },
      orderBy: { cardName: "asc" },
    });
  } catch (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
}

/**
 * Pins a printing in place of the card's former pin, if any. Pinning it twice changes nothing.
 *
 * The number of pins is counted before the write, not with it: requests sent together may pass the
 * limit by their own number. It bounds an account; nothing breaks past it.
 *
 * @returns `full` when the account holds {@link MAX_PRINTING_PINS} pins, of other cards
 */
export async function savePin(
  userId: string,
  { oracleId, ...pin }: StoredPin & { readonly oracleId: string }
): Promise<"saved" | "full"> {
  const others = await prisma.printingPin.count({
    where: { userId, oracleId: { not: oracleId } },
  });
  if (others >= MAX_PRINTING_PINS) return "full";
  await prisma.printingPin.upsert({
    where: { userId_oracleId: { userId, oracleId } },
    update: pin,
    create: { userId, oracleId, ...pin },
    select: { id: true },
  });
  return "saved";
}

/** Removes the pin of a printing. Without one, as after a pin of another printing, it does nothing. */
export async function removePin(
  userId: string,
  scryfallId: string
): Promise<void> {
  await prisma.printingPin.deleteMany({ where: { userId, scryfallId } });
}
