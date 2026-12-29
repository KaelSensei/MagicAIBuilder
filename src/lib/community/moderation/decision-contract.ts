/**
 * What a moderator's decision says, as the browser and the server share it: the
 * items that can be hidden, the two actions, the moderators' list of hidden
 * items and the statement of reasons an author reads (I-38 requirements 3.1 to
 * 3.4).
 *
 * Community context, moderation. Pure and free of Zod.
 * `/api/moderation/decisions` and `/api/user/moderation-decisions` build these
 * shapes; `decision-client.ts` checks them with the guards below.
 *
 * @module community/moderation/decision-contract
 */
import {
  isReportedItem,
  type ReportCategory,
  type ReportedItem,
  type ReportTarget,
} from "@/lib/community/reports/report-contract";
import { isRecord } from "@/lib/guards";

/** The kinds of item a moderator can hide, each with its own state. */
export const MODERATED_TYPES = [
  "deck",
  "comment",
  "review",
  "profile",
  "package",
] as const;

/** One of {@link MODERATED_TYPES}. */
export type ModeratedType = (typeof MODERATED_TYPES)[number];

const MODERATED_TYPE_VALUES: readonly unknown[] = MODERATED_TYPES;

/** Whether a value is one of {@link MODERATED_TYPES}. */
export function isModeratedType(value: unknown): value is ModeratedType {
  return MODERATED_TYPE_VALUES.includes(value);
}

/** One item a decision is about. */
export interface ModeratedTarget {
  readonly type: ModeratedType;
  readonly id: string;
}

/**
 * The item a decision on a reported one is about. A share link has no content
 * of its own: hiding what it shows hides its deck, whose id the report holds.
 *
 * @returns null for a wishlist, which has no words of its owner's to hide
 */
export function moderatedTargetOf({
  type,
  id,
}: ReportTarget): ModeratedTarget | null {
  if (type === "wishlist") return null;
  return { type: type === "shareLink" ? "deck" : type, id };
}

/** What a moderator can do to an item. */
export const DECISION_ACTIONS = ["hide", "restore"] as const;

/** One of {@link DECISION_ACTIONS}. */
export type DecisionAction = (typeof DECISION_ACTIONS)[number];

/** Whether other players' reports led to it, or the moderator's own review. */
export type DecisionOrigin = "report" | "ownReview";

/** The grounds of a restriction, the two categories a report has. */
export const DECISION_GROUNDS = [
  "illegal",
  "rules",
] as const satisfies readonly ReportCategory[];

/** One of {@link DECISION_GROUNDS}. */
export type DecisionGround = (typeof DECISION_GROUNDS)[number];

const GROUND_VALUES: readonly unknown[] = DECISION_GROUNDS;

/** Whether a value is one of {@link DECISION_GROUNDS}. */
export function isDecisionGround(value: unknown): value is DecisionGround {
  return GROUND_VALUES.includes(value);
}

/** The longest account of the facts, as long as a report's explanation. */
export const MAX_FACTS_LENGTH = 2000;

/** Body of `POST /api/moderation/decisions`. */
export type DecisionRequest =
  | {
      readonly action: "hide";
      readonly target: ModeratedTarget;
      readonly ground: DecisionGround;
      /** What was found, in the moderator's words; the author reads them. */
      readonly facts: string;
      /** The waiting reports of the item the moderator has read; closed with it. */
      readonly reportIds: readonly string[];
    }
  | {
      readonly action: "restore";
      readonly target: ModeratedTarget;
      readonly facts: string;
    };

/** What `POST /api/moderation/decisions` answers. */
export interface DecisionResponse {
  /** False when the item already was as asked: nothing more was recorded. */
  readonly changed: boolean;
}

/** Whether a body is a {@link DecisionResponse}. */
export function isDecisionResponse(value: unknown): value is DecisionResponse {
  return isRecord(value) && typeof value.changed === "boolean";
}

/** Why an item is hidden. */
export interface HidingReasons {
  readonly ground: DecisionGround;
  readonly facts: string;
  /** ISO 8601. */
  readonly decidedAt: string;
}

/** One item hidden now, as a moderator reads it. */
export interface HiddenItem {
  readonly target: ModeratedTarget;
  readonly item: ReportedItem;
  /** The reasons of the decision in force; null when none was recorded. */
  readonly reasons: HidingReasons | null;
  /** The reader wrote it, so another moderator has to decide. */
  readonly isOwn: boolean;
}

/** What `GET /api/moderation/decisions` answers. */
export interface HiddenItemsResponse {
  readonly items: readonly HiddenItem[];
}

/** One decision about the reader's own content: its statement of reasons. */
export interface DecisionStatement {
  readonly id: string;
  readonly target: ModeratedTarget;
  /** The deck's or package's name, or the player's; null once it was deleted. */
  readonly name: string | null;
  readonly action: DecisionAction;
  readonly origin: DecisionOrigin;
  /** Null for a restore. */
  readonly ground: DecisionGround | null;
  readonly facts: string;
  /** ISO 8601. */
  readonly decidedAt: string;
  /** Whether the item is hidden by this very decision today. */
  readonly isInForce: boolean;
}

/** What `GET /api/user/moderation-decisions` answers, the newest first. */
export interface DecisionStatementsResponse {
  readonly statements: readonly DecisionStatement[];
}

function isModeratedTarget(value: unknown): value is ModeratedTarget {
  return (
    isRecord(value) &&
    isModeratedType(value.type) &&
    typeof value.id === "string"
  );
}

function isHidingReasons(value: unknown): value is HidingReasons {
  return (
    isRecord(value) &&
    isDecisionGround(value.ground) &&
    typeof value.facts === "string" &&
    typeof value.decidedAt === "string"
  );
}

function isHiddenItem(value: unknown): value is HiddenItem {
  return (
    isRecord(value) &&
    isModeratedTarget(value.target) &&
    isReportedItem(value.item) &&
    (value.reasons === null || isHidingReasons(value.reasons)) &&
    typeof value.isOwn === "boolean"
  );
}

/** Whether a body is a {@link HiddenItemsResponse}. */
export function isHiddenItemsResponse(
  value: unknown
): value is HiddenItemsResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every(isHiddenItem)
  );
}

function isDecisionStatement(value: unknown): value is DecisionStatement {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isModeratedTarget(value.target) &&
    (value.name === null || typeof value.name === "string") &&
    (value.action === "hide" || value.action === "restore") &&
    (value.origin === "report" || value.origin === "ownReview") &&
    (value.ground === null || isDecisionGround(value.ground)) &&
    typeof value.facts === "string" &&
    typeof value.decidedAt === "string" &&
    typeof value.isInForce === "boolean"
  );
}

/** Whether a body is a {@link DecisionStatementsResponse}. */
export function isDecisionStatementsResponse(
  value: unknown
): value is DecisionStatementsResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.statements) &&
    value.statements.every(isDecisionStatement)
  );
}
