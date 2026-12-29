/**
 * The filling of the wanted list as the application runs it: PostgreSQL and Scryfall behind the use
 * cases.
 *
 * Collection context, composition, server only.
 *
 * @module collection/wanted/fill/wanted-fill.server
 */
import "server-only";
import { prismaWantedItemStore } from "@/lib/collection/wanted/prisma-wanted-item-store";
import { scryfallPrintings } from "@/lib/collection/wanted/scryfall-printings";
import { prisma } from "@/lib/db/prisma";
import { prismaPlanReader } from "./prisma-plan-reader";
import { makeWantedFill } from "./wanted-fill";

export const wantedFill = makeWantedFill({
  store: prismaWantedItemStore(prisma),
  printings: scryfallPrintings,
  plan: prismaPlanReader(prisma),
});
