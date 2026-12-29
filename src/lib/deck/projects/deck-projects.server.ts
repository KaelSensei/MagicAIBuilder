/**
 * Deck projects as the application runs them: PostgreSQL and Scryfall behind the use cases.
 *
 * Deck building context, composition, server only.
 *
 * @module deck/projects/deck-projects.server
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { makeDeckProjects } from "./deck-projects";
import { prismaDeckProjectStore } from "./prisma-deck-project-store";
import { prismaProjectDecks } from "./prisma-project-decks";
import { scryfallProjectCommanders } from "./scryfall-project-commanders";

export const deckProjects = makeDeckProjects({
  store: prismaDeckProjectStore(prisma),
  decks: prismaProjectDecks(prisma),
  commanders: scryfallProjectCommanders,
});
