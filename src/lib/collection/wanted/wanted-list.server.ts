/**
 * The wanted list as the application runs it: PostgreSQL and Scryfall behind the use cases.
 *
 * Collection context, composition, server only.
 *
 * @module collection/wanted/wanted-list.server
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { prismaWantedItemStore } from "./prisma-wanted-item-store";
import { scryfallPrintings } from "./scryfall-printings";
import { makeWantedList } from "./wanted-list";

export const wantedList = makeWantedList({
  store: prismaWantedItemStore(prisma),
  printings: scryfallPrintings,
});
