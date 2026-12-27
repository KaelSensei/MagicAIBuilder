/**
 * The body `PATCH /api/moderation/bug-reports` accepts, and no other field.
 *
 * @module bug-report/triage-schema
 */
import { z } from "zod";
import { REFERENCE_PATTERN } from "./bug-report";
import { MAX_ISSUE_NUMBER } from "./github-issue";
import { BUG_REPORT_STATUSES, MAX_ANSWER_LENGTH } from "./triage";

/** Checks an untrusted body. A blank answer reads as none. */
export const triageSchema = z.strictObject({
  reference: z.string().regex(REFERENCE_PATTERN),
  status: z.enum(BUG_REPORT_STATUSES),
  answer: z
    .string()
    .trim()
    .max(MAX_ANSWER_LENGTH)
    .nullable()
    .transform((answer) => answer || null),
  issueNumber: z.int().min(1).max(MAX_ISSUE_NUMBER).nullable(),
  /** The `triagedAt` the moderator had on screen. */
  seenAt: z.iso
    .datetime()
    .nullable()
    .transform((seenAt) => (seenAt === null ? null : new Date(seenAt))),
});

/** The body, as a browser writes it. */
export type TriageRequest = z.input<typeof triageSchema>;
