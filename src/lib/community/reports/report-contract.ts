/**
 * What a report of public content says, as the browser and the server share
 * it: the kinds of item, the reasons, the acknowledgement and the moderators'
 * queue (I-38 requirements 2.1 to 2.5).
 *
 * Community context, reports. Pure and free of Zod, so the report dialog can
 * read it. `POST /api/reports` and `/api/moderation/reports` build these
 * shapes; `report-client.ts` checks them with the guards below.
 * Not responsible for: who may report what (`report-rules.ts`).
 *
 * @module community/reports/report-contract
 */
import { isRecord } from "@/lib/guards";

/**
 * The kinds of public item a player can report. A deck's description (its
 * primer) and its feedback question have no address of their own and are
 * reported with the deck. A card's note is never public.
 */
export const REPORT_TARGET_TYPES = [
  "deck",
  "comment",
  "review",
  "profile",
  "package",
  "shareLink",
  "wishlist",
] as const;

/** One of {@link REPORT_TARGET_TYPES}. */
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

const TARGET_TYPE_VALUES: readonly unknown[] = REPORT_TARGET_TYPES;

/** Whether a value is one of {@link REPORT_TARGET_TYPES}. */
export function isReportTargetType(value: unknown): value is ReportTargetType {
  return TARGET_TYPE_VALUES.includes(value);
}

/**
 * One item. The browser names a shared deck and a wishlist's gift page by the
 * link's token, the only thing its reader holds; the server stores and answers
 * the id of the deck, or of the gift settings, instead: a token never leaves
 * with a report, nor does the owner of a page that names nobody.
 */
export interface ReportTarget {
  readonly type: ReportTargetType;
  readonly id: string;
}

/** The longest id or token a report may name; ours have at most 64 characters. */
export const MAX_TARGET_ID_LENGTH = 64;

/** The reasons a player may give, stored as they are. */
export const REPORT_REASONS = [
  "spam",
  "harassment",
  "illegal_content",
  "other",
] as const;

/** One of {@link REPORT_REASONS}. */
export type ReportReason = (typeof REPORT_REASONS)[number];

const REASON_VALUES: readonly unknown[] = REPORT_REASONS;

/** Whether a value is one of {@link REPORT_REASONS}. */
export function isReportReason(value: unknown): value is ReportReason {
  return REASON_VALUES.includes(value);
}

/**
 * What the reporter says it is: against the law, or against the site's rules.
 * I-38 requirement 2.3 asks a report to separate the two.
 */
export type ReportCategory = "illegal" | "rules";

/** The category a reason belongs to. */
export function reportCategoryOf(reason: ReportReason): ReportCategory {
  return reason === "illegal_content" ? "illegal" : "rules";
}

/** The reasons that say an item breaks the site's rules, in the dialog's order. */
export const RULES_REASONS: readonly ReportReason[] = REPORT_REASONS.filter(
  (reason) => reportCategoryOf(reason) === "rules"
);

/** The longest explanation, as long as the longest comment. */
export const MAX_EXPLANATION_LENGTH = 2000;

/** Body of `POST /api/reports`. */
export interface ReportRequest {
  readonly target: ReportTarget;
  readonly reason: ReportReason;
  /** What is wrong, in the reporter's words; never blank. */
  readonly explanation: string;
  /** The reporter states that they believe it to be accurate; always true. */
  readonly goodFaith: true;
}

/**
 * The acknowledgement: `pending` while the report waits for a moderator,
 * `closed` when a moderator already ruled on an earlier report of the same
 * item by the same player, which a new one does not reopen.
 */
export interface ReportReceipt {
  readonly status: "pending" | "closed";
  /** What the reporter and the moderators call the report. */
  readonly reference: string;
}

/** Whether a body is a {@link ReportReceipt}. */
export function isReportReceipt(value: unknown): value is ReportReceipt {
  return (
    isRecord(value) &&
    (value.status === "pending" || value.status === "closed") &&
    typeof value.reference === "string"
  );
}

/** How many characters of the id a reference keeps: its random end. */
const REFERENCE_LENGTH = 8;

/**
 * The reference of a stored report, short enough to copy by hand. It is read
 * from the id, so nothing more is stored; the last eight characters of a cuid
 * are its random block.
 */
export function reportReferenceOf(reportId: string): string {
  return `R-${reportId.slice(-REFERENCE_LENGTH).toUpperCase()}`;
}

/** The item of a case, as a moderator reads it. */
export interface ReportedItem {
  /** The deck's or package's name, or the player's; empty for a wishlist, which has none. */
  readonly name: string;
  /** What the item says, cut short; null when it says nothing or is private now. */
  readonly text: string | null;
  /** Its author's username; null when they have none or are gone. */
  readonly author: string | null;
  /** Its author's name and username (`playerLabelOf`); null when they are gone. */
  readonly authorLabel: string | null;
  /** The page that shows it, without a locale; null when no page does. */
  readonly path: string | null;
  /** Whether a visitor can still meet it. */
  readonly isPublic: boolean;
  /** Whether a moderator hid it. */
  readonly isHidden: boolean;
}

/** One report of a case. */
export interface CaseReport {
  readonly id: string;
  readonly reference: string;
  readonly reason: ReportReason;
  /** Empty for a report filed before an explanation was asked for. */
  readonly explanation: string;
  /** ISO 8601. */
  readonly createdAt: string;
  /** The reporter's name and username (`playerLabelOf`); null once their account is deleted. */
  readonly reporter: string | null;
}

/** Every waiting report of one item, so duplicates are read and closed once. */
export interface ReportCase {
  readonly target: ReportTarget;
  /** Null once the item was deleted. */
  readonly item: ReportedItem | null;
  /** The reader wrote it, so another moderator has to decide. */
  readonly isOwn: boolean;
  /** The waiting reports, more than `reports` holds when the item has very many. */
  readonly reportCount: number;
  readonly reports: readonly CaseReport[];
}

/** What a moderator may decide about a waiting report. */
export const REPORT_DECISIONS = ["reviewed", "dismissed"] as const;

/** One of {@link REPORT_DECISIONS}. */
export type ReportDecision = (typeof REPORT_DECISIONS)[number];

/** What `GET /api/moderation/reports` answers. */
export interface ReportQueueResponse {
  readonly cases: readonly ReportCase[];
}

/** What `PATCH /api/moderation/reports` answers. */
export interface ReportsClosedResponse {
  readonly closed: number;
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

/** Whether a value is a {@link ReportedItem}. */
export function isReportedItem(value: unknown): value is ReportedItem {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    isStringOrNull(value.text) &&
    isStringOrNull(value.author) &&
    isStringOrNull(value.authorLabel) &&
    isStringOrNull(value.path) &&
    typeof value.isPublic === "boolean" &&
    typeof value.isHidden === "boolean"
  );
}

function isCaseReport(value: unknown): value is CaseReport {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.reference === "string" &&
    isReportReason(value.reason) &&
    typeof value.explanation === "string" &&
    typeof value.createdAt === "string" &&
    isStringOrNull(value.reporter)
  );
}

function isReportCase(value: unknown): value is ReportCase {
  return (
    isRecord(value) &&
    isRecord(value.target) &&
    isReportTargetType(value.target.type) &&
    typeof value.target.id === "string" &&
    (value.item === null || isReportedItem(value.item)) &&
    typeof value.isOwn === "boolean" &&
    typeof value.reportCount === "number" &&
    Array.isArray(value.reports) &&
    value.reports.every(isCaseReport)
  );
}

/** Whether a body is a {@link ReportQueueResponse}. */
export function isReportQueueResponse(
  value: unknown
): value is ReportQueueResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.cases) &&
    value.cases.every(isReportCase)
  );
}

/** Whether a body is a {@link ReportsClosedResponse}. */
export function isReportsClosedResponse(
  value: unknown
): value is ReportsClosedResponse {
  return isRecord(value) && typeof value.closed === "number";
}
