/**
 * Moving the main build from one of its builds: promoting changes, taking a promotion back, and
 * "Make this the main build" (I-55 slice 7, requirements 5.1, 5.3, 5.6).
 *
 * Deck building, application, on the `DeckBuildStore` port. Each move is one unit of work, made on
 * the lists the player saw in the preview.
 *
 * Not responsible for: what a move does to the lists (`main-move.ts`) or to the rows
 * (`main-write.ts`).
 *
 * @module deck/builds/deck-build-move-use-cases
 */
import { restoredDeckCards } from "@/lib/deck/snapshot-restore";
import type { BuildPlace } from "./build-edit";
import { MAX_BUILD_NAME_LENGTH } from "./build-limits";
import { buildCardOf } from "./build-rows";
import type {
  DeckBuildStore,
  MainRewriteResult,
  PlayerBuild,
} from "./deck-build-store";
import {
  mainFromBuild,
  promotion,
  promotionUndone,
  type MainFromBuildRefusal,
  type PromotionResult,
} from "./main-move";
import { mainWrite, writeBackTo } from "./main-write";

/** The build a move comes from, and the lists its preview was made from. */
interface MoveRequest {
  readonly build: PlayerBuild;
  readonly listsFingerprint: string;
}

/** Chosen changes to give to the main build. */
export interface PromoteRequest extends MoveRequest {
  readonly places: readonly BuildPlace[];
  readonly promotedAt: Date;
}

/** A promotion to take back. */
export interface UndoPromotionRequest extends MoveRequest {
  /** The version the promotion kept. */
  readonly snapshotId: string;
}

/** A build to make the main one. */
export interface MakeMainRequest extends MoveRequest {
  /** Names the build that keeps the old main build, in the player's language. */
  readonly previousName: string;
  readonly madeAt: Date;
}

/** Why a promotion, or its undo, stored nothing. */
export type PromotionRefusal = Exclude<PromotionResult, { kind: "moved" }>;

/**
 * Names the version that keeps a main build before it moves. Stored, not translated, as a
 * review's is.
 *
 * @returns e.g. "Main build · 2026-12-28 14:32 UTC"
 */
export function mainSnapshotName(at: Date): string {
  const iso = at.toISOString();
  return `Main build · ${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/** Gives the main build chosen changes of a build, all of them or none (5.1). */
export const promoteChanges = (
  { build, listsFingerprint, places, promotedAt }: PromoteRequest,
  store: Pick<DeckBuildStore, "rewriteMain">
): Promise<MainRewriteResult<PromotionRefusal>> =>
  store.rewriteMain<PromotionRefusal>(build, {
    listsFingerprint,
    snapshotName: mainSnapshotName(promotedAt),
    rewrite: ({ rows, ...lists }) => {
      const result = promotion(lists, build.buildId, places);
      if (result.kind !== "moved") return { refusal: result };
      const { changes, builds } = result.move;
      return { write: mainWrite(rows, changes), builds };
    },
  });

/**
 * Puts back the main build a promotion kept, with its notes and printings, and gives the build its
 * changes again.
 */
export async function undoPromotion(
  { build, listsFingerprint, snapshotId }: UndoPromotionRequest,
  store: Pick<DeckBuildStore, "rewriteMain" | "readSnapshot">
): Promise<MainRewriteResult<PromotionRefusal>> {
  const kept = await store.readSnapshot(build, snapshotId);
  if (kept === null) return { kind: "not-found" };
  const earlier = restoredDeckCards(build.deckId, kept.cardList);
  return store.rewriteMain<PromotionRefusal>(build, {
    listsFingerprint,
    // The build keeps every card the promotion had brought, so nothing is lost without a version.
    snapshotName: null,
    rewrite: ({ rows, ...lists }) => {
      const before = earlier.map(buildCardOf);
      const result = promotionUndone(lists, build.buildId, before);
      return result.kind === "moved"
        ? { write: writeBackTo(rows, earlier), builds: result.move.builds }
        : { refusal: result };
    },
  });
}

/**
 * Makes a build the main one (5.3). The old main build stays as a build, with the brackets the
 * deck had, and the deck takes the build's: they are said of a list of cards. "Assembled separately" goes with the old main
 * build too: the two physical decks stay as they are.
 */
export const makeBuildMain = (
  { build, listsFingerprint, previousName, madeAt }: MakeMainRequest,
  store: Pick<DeckBuildStore, "rewriteMain">
): Promise<MainRewriteResult<MainFromBuildRefusal>> =>
  store.rewriteMain<MainFromBuildRefusal>(build, {
    listsFingerprint,
    snapshotName: mainSnapshotName(madeAt),
    rewrite: ({ rows, brackets, ...lists }) => {
      const result = mainFromBuild(lists, build.buildId);
      if (result.kind !== "moved") return { refusal: result };
      const { move, previous } = result;
      const made = lists.builds.find(({ id }) => id === build.buildId);
      return {
        write: mainWrite(rows, move.changes),
        builds: move.builds,
        brackets: {
          // A build without a target has the deck's.
          targetBracket: made?.targetBracket ?? brackets.targetBracket,
          manualBracket: made?.manualBracket ?? null,
        },
        newBuild: {
          details: {
            name: freeName(
              previousName,
              lists.builds.map(({ name }) => name)
            ),
            description: null,
            ...brackets,
          },
          changes: previous,
          // The other cards on the table are the old main build's from now on.
          takesMarkOf: build.buildId,
        },
      };
    },
  });

/** The name, with a number after it when another build has it. */
function freeName(wanted: string, taken: readonly string[]): string {
  const used = new Set(taken);
  let name = wanted;
  for (let number = 2; used.has(name); number += 1) {
    const end = ` ${number}`;
    name = `${wanted.slice(0, MAX_BUILD_NAME_LENGTH - end.length).trimEnd()}${end}`;
  }
  return name;
}
