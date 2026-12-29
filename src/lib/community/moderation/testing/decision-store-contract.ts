/**
 * The shared contract suite of the decision store port (ADR 0005), run against
 * the in-memory fake and, on a throwaway PostgreSQL, the Prisma adapter.
 *
 * @module community/moderation/testing/decision-store-contract
 */
import { expect } from "vitest";
import type { ModeratedTarget } from "@/lib/community/moderation/decision-contract";
import type {
  DecisionDraft,
  DecisionStore,
} from "@/lib/community/moderation/decision-ports";

/** One store under test. */
export interface DecisionStoreHarness {
  readonly store: DecisionStore;
  /** @returns the id of a new account */
  readonly seedPlayer: () => Promise<string>;
  /** @returns a new visible comment by the author */
  readonly seedComment: (authorId: string) => Promise<ModeratedTarget>;
  /** @returns the id of a waiting report of the item */
  readonly seedReport: (
    target: ModeratedTarget,
    reporterId: string | null
  ) => Promise<string>;
  /** Whether the report still waits. */
  readonly isWaiting: (reportId: string) => Promise<boolean>;
}

/** One expectation of the contract. */
export interface DecisionStoreContractCase {
  readonly name: string;
  readonly run: (harness: DecisionStoreHarness) => Promise<void>;
}

/** An author's comment, a moderator, and the two decisions about it. */
async function scene(harness: DecisionStoreHarness) {
  const [authorId, moderatorId] = [
    await harness.seedPlayer(),
    await harness.seedPlayer(),
  ];
  const target = await harness.seedComment(authorId);
  const by = { target, authorId, moderatorId };
  const hide = (reportIds: readonly string[] = []): DecisionDraft => ({
    ...by,
    action: "hide",
    ground: "rules",
    facts: "It is an advert.",
    reportIds,
  });
  const restore: DecisionDraft = {
    ...by,
    action: "restore",
    facts: "It was no advert.",
  };
  const isHidden = async () =>
    (await harness.store.hiddenTargets()).some(
      (found) => found.target.id === target.id
    );
  return { authorId, moderatorId, target, hide, restore, isHidden };
}

/** Every case of the `DecisionStore` contract. */
export const DECISION_STORE_CONTRACT_CASES: readonly DecisionStoreContractCase[] =
  [
    {
      name: "hides an item, records why, and lists it with its reasons",
      run: async (harness) => {
        const { authorId, target, hide } = await scene(harness);

        expect(await harness.store.apply(hide())).toBe(true);

        const [recorded] = await harness.store.decisionsAbout(authorId);
        expect(recorded).toMatchObject({
          target,
          action: "hide",
          ground: "rules",
          facts: "It is an advert.",
        });
        const hidden = await harness.store.hiddenTargets();
        expect(
          hidden.find((found) => found.target.id === target.id)?.hiddenBy?.id
        ).toBe(recorded?.id);
      },
    },
    {
      name: "records nothing when the item already is as asked",
      run: async (harness) => {
        const { authorId, hide, restore } = await scene(harness);

        expect(await harness.store.apply(restore)).toBe(false);
        expect(await harness.store.apply(hide())).toBe(true);
        expect(await harness.store.apply(hide())).toBe(false);

        expect(await harness.store.decisionsAbout(authorId)).toHaveLength(1);
      },
    },
    {
      name: "restores an item with a second decision, and keeps the first",
      run: async (harness) => {
        const { authorId, hide, restore, isHidden } = await scene(harness);
        await harness.store.apply(hide());

        expect(await harness.store.apply(restore)).toBe(true);

        expect(await isHidden()).toBe(false);
        const decisions = await harness.store.decisionsAbout(authorId);
        expect(decisions.map(({ action }) => action)).toEqual([
          "restore",
          "hide",
        ]);
        expect(decisions[0]).toMatchObject({
          ground: null,
          origin: "ownReview",
        });
      },
    },
    {
      name: "closes the reports that were read, on this item only",
      run: async (harness) => {
        const { authorId, target, hide } = await scene(harness);
        const reporter = await harness.seedPlayer();
        const other = await harness.seedComment(authorId);
        const read = await harness.seedReport(target, reporter);
        const unread = await harness.seedReport(
          target,
          await harness.seedPlayer()
        );
        const elsewhere = await harness.seedReport(other, reporter);

        await harness.store.apply(hide([read, elsewhere]));

        expect(await harness.isWaiting(read)).toBe(false);
        expect(await harness.isWaiting(unread)).toBe(true);
        expect(await harness.isWaiting(elsewhere)).toBe(true);
        const [recorded] = await harness.store.decisionsAbout(authorId);
        expect(recorded?.origin).toBe("report");
      },
    },
    {
      name: "still follows a report whose sender deleted their account",
      run: async (harness) => {
        const { authorId, target, hide } = await scene(harness);
        const report = await harness.seedReport(target, null);

        await harness.store.apply(hide([report]));

        const [recorded] = await harness.store.decisionsAbout(authorId);
        expect(recorded?.origin).toBe("report");
      },
    },
    {
      name: "calls it the moderator's own review when the only report is theirs",
      run: async (harness) => {
        const { authorId, moderatorId, target, hide } = await scene(harness);
        const own = await harness.seedReport(target, moderatorId);

        await harness.store.apply(hide([own]));

        expect(await harness.isWaiting(own)).toBe(false);
        const [recorded] = await harness.store.decisionsAbout(authorId);
        expect(recorded?.origin).toBe("ownReview");
      },
    },
  ];
