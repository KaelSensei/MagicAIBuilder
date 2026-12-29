/**
 * Reads the builds of the account's decks, for its archive.
 *
 * Identity context, adapter.
 *
 * @module account-export/prisma-build-rows
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { SHOWN_WITH_DECK } from "@/lib/deck/builds/build-visibility";
import {
  separateBuildIds,
  shownBuildIds,
} from "@/lib/deck/builds/prisma-counted-builds";
import type { AccountRows } from "./account-row-selects";
import {
  DECK_BUILD,
  DECK_BUILD_CHANGE,
  type DeckBuildRow,
} from "./archive-builds";
import { noneBeforeTheTable } from "./none-before-the-table";

/** @returns the builds of these decks, and the changes of those builds */
export async function readBuildRows(deckIds: {
  in: string[];
}): Promise<Pick<AccountRows, "deckBuilds" | "deckBuildChanges">> {
  const builds = await noneBeforeTheTable(
    prisma.deckBuild.findMany({
      where: { deckId: deckIds },
      select: DECK_BUILD,
      orderBy: { position: "asc" },
    })
  );
  if (builds.length === 0) return { deckBuilds: [], deckBuildChanges: [] };
  const [deckBuildChanges, marked, shownIds] = await Promise.all([
    prisma.deckBuildChange.findMany({
      where: { buildId: { in: builds.map(({ id }) => id) } },
      select: DECK_BUILD_CHANGE,
      orderBy: { position: "asc" },
    }),
    separateBuildIds(prisma, { deckId: deckIds }),
    shownBuildIds(prisma, { deckId: deckIds }),
  ]);
  const separate = new Set(marked);
  const shown = new Set(shownIds);
  const deckBuilds = builds.map((build): DeckBuildRow => ({
    ...build,
    assembledSeparately: separate.has(build.id),
    visibility: shown.has(build.id) ? SHOWN_WITH_DECK : "private",
  }));
  return { deckBuilds, deckBuildChanges };
}
