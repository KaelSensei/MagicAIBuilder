/**
 * Hiding and restoring an item, listing what is hidden, and telling an author
 * why (I-38 requirements 3.1 to 3.5).
 *
 * Community context, moderation. The routes let a moderator in
 * (`requireModerator`) and parse; the rules are here and in the ports'
 * contracts. Every call is one person's decision: nothing else calls
 * `decide` (requirement 3.4).
 *
 * @module community/moderation/decision-use-cases
 */
import {
  targetKey,
  type ReportTargets,
} from "@/lib/community/reports/report-ports";
import { isOwnContent } from "@/lib/community/reports/report-rules";
import type {
  DecisionRequest,
  DecisionStatement,
  HiddenItem,
  HidingReasons,
} from "./decision-contract";
import type {
  DecisionStore,
  PublicContentCache,
  StoredDecision,
} from "./decision-ports";

/** The adapters the use cases run on; `decision-server.ts` passes the real ones. */
export interface DecisionPorts {
  readonly targets: Pick<ReportTargets, "describe">;
  readonly decisions: DecisionStore;
  readonly cache: PublicContentCache;
}

/**
 * - `done`: the item is as asked; `changed` is false when it already was;
 * - `not-found`: no such item, or it was deleted;
 * - `own-content`: the moderator wrote it, so another one has to decide.
 */
export type DecideResult =
  | { readonly kind: "done"; readonly changed: boolean }
  | { readonly kind: "not-found" }
  | { readonly kind: "own-content" };

/**
 * Carries out one moderator's decision about one item.
 *
 * Safe to repeat: the second call changes nothing and records nothing. The
 * caches are purged each time, so a retry also repairs a purge that failed
 * after the decision was stored.
 */
export async function decide(
  request: DecisionRequest,
  moderatorId: string,
  { targets, decisions, cache }: DecisionPorts
): Promise<DecideResult> {
  const { target } = request;
  const described = (await targets.describe([target])).get(targetKey(target));
  if (!described) return { kind: "not-found" };
  const { authorId } = described;
  if (isOwnContent(authorId, moderatorId)) return { kind: "own-content" };

  const changed = await decisions.apply({ ...request, authorId, moderatorId });
  cache.purge();
  return { kind: "done", changed };
}

function reasonsOf(decision: StoredDecision | null): HidingReasons | null {
  if (decision === null || decision.ground === null) return null;
  return {
    ground: decision.ground,
    facts: decision.facts,
    decidedAt: decision.decidedAt.toISOString(),
  };
}

/** The items hidden now, for a moderator who may restore them. */
export async function readHiddenItems(
  moderatorId: string,
  { targets, decisions }: DecisionPorts
): Promise<readonly HiddenItem[]> {
  const hidden = await decisions.hiddenTargets();
  const items = await targets.describe(hidden.map(({ target }) => target));
  return hidden.flatMap(({ target, hiddenBy }) => {
    const described = items.get(targetKey(target));
    if (!described) return [];
    return {
      target,
      item: described.item,
      reasons: reasonsOf(hiddenBy),
      isOwn: isOwnContent(described.authorId, moderatorId),
    };
  });
}

/**
 * Every decision about an author's own content, with its reasons. Who reported
 * the item is not in it, and neither is the moderator.
 */
export async function readStatements(
  authorId: string,
  { targets, decisions }: DecisionPorts
): Promise<readonly DecisionStatement[]> {
  const stored = await decisions.decisionsAbout(authorId);
  const items = await targets.describe(stored.map(({ target }) => target));
  const ruled = new Set<string>();
  return stored.map((decision) => {
    const key = targetKey(decision.target);
    // The latest first: any later decision on the item was met already.
    const isLatest = !ruled.has(key);
    ruled.add(key);
    // Field by field: a store row may hold who decided, whom no author is told.
    const { id, target, action, origin, ground, facts } = decision;
    return {
      id,
      target,
      action,
      origin,
      ground,
      facts,
      name: items.get(key)?.item.name ?? null,
      decidedAt: decision.decidedAt.toISOString(),
      isInForce: isLatest && decision.action === "hide",
    };
  });
}
