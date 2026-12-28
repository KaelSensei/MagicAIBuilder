/**
 * The builds of the account's decks (I-55), for the account archive (I-38
 * requirement 7): the columns read, and what the archive says of each.
 *
 * Identity context, pure.
 *
 * @module account-export/archive-builds
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  BUILD_VISIBILITIES,
  type BuildVisibility,
} from "@/lib/deck/builds/build-visibility";

/** A build's exported columns, but its two marks, read apart (`prisma-counted-builds.ts`). */
export const DECK_BUILD = {
  id: true,
  deckId: true,
  slug: true,
  name: true,
  description: true,
  position: true,
  targetBracket: true,
  manualBracket: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.DeckBuildSelect;

/** A change's exported columns; `lineKey` is left out: it repeats the zone or the slot, and the name. */
export const DECK_BUILD_CHANGE = {
  buildId: true,
  position: true,
  zone: true,
  slot: true,
  cardName: true,
  expected: true,
  value: true,
} as const satisfies Prisma.DeckBuildChangeSelect;

/** One build as the reader returns it. */
export type DeckBuildRow = Prisma.DeckBuildGetPayload<{
  select: typeof DECK_BUILD;
}> & {
  readonly assembledSeparately: boolean;
  readonly visibility: BuildVisibility;
};

/** One change of a build as the reader returns it. */
export type DeckBuildChangeRow = Prisma.DeckBuildChangeGetPayload<{
  select: typeof DECK_BUILD_CHANGE;
}>;

const instant = z.iso.datetime();

/** A build of the deck (I-55): what sets it apart from the deck's own cards. */
export const archivedBuild = z.strictObject({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  position: z.number().int(),
  targetBracket: z.number().int().nullable(),
  manualBracket: z.number().int().nullable(),
  /** Kept beside the deck's own cards: its copies add to theirs. */
  assembledSeparately: z.boolean(),
  /** Who sees it: its owner alone, or whoever reads the deck. */
  visibility: z.enum(BUILD_VISIBILITIES),
  createdAt: instant,
  updatedAt: instant,
  changes: z.array(
    z.strictObject({
      position: z.number().int(),
      /** One of the two is set: the zone of a line, or a command-zone slot. */
      zone: z.string().nullable(),
      slot: z.string().nullable(),
      cardName: z.string(),
      /** What the deck held, and what the build holds, as stored; null for nothing. */
      expected: z.unknown(),
      value: z.unknown(),
    })
  ),
});

/** @returns the build as the archive publishes it, its changes in the order given */
export function buildOf(
  build: DeckBuildRow,
  changes: readonly DeckBuildChangeRow[]
): z.infer<typeof archivedBuild> {
  return {
    id: build.id,
    slug: build.slug,
    name: build.name,
    description: build.description,
    position: build.position,
    targetBracket: build.targetBracket,
    manualBracket: build.manualBracket,
    assembledSeparately: build.assembledSeparately,
    visibility: build.visibility,
    createdAt: build.createdAt.toISOString(),
    updatedAt: build.updatedAt.toISOString(),
    changes: changes.map((change) => ({
      position: change.position,
      zone: change.zone,
      slot: change.slot,
      cardName: change.cardName,
      expected: change.expected,
      value: change.value,
    })),
  };
}
