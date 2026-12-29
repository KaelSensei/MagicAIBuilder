/**
 * Where a player's printing rule is kept: one `PrintingPreference` row per
 * account (I-57 slice 4).
 *
 * Deck building, Prisma adapter. Every query is keyed by the account's id, as
 * `requireAuth` resolved it.
 *
 * @module printing/printing-preference-store
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { preferenceOf, ruleOf } from "./printing-preference";
import { PRINTING_PREFERENCE_ROW } from "./printing-preference-row";
import type { PrintingRule } from "./printing-rule";

/** @returns the rule the player saved, or null while they have saved none */
export async function readPrintingRule(
  userId: string
): Promise<PrintingRule | null> {
  const stored = await prisma.printingPreference.findUnique({
    where: { userId },
    select: PRINTING_PREFERENCE_ROW,
  });
  return stored && ruleOf(stored);
}

/** Saves the player's rule in place of the one they had. Saving it twice changes nothing. */
export async function savePrintingRule(
  userId: string,
  rule: PrintingRule
): Promise<void> {
  const fields = preferenceOf(rule);
  await prisma.printingPreference.upsert({
    where: { userId },
    update: fields,
    create: { userId, ...fields },
    select: { id: true },
  });
}
