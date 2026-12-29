/**
 * Which code the site runs, for a problem report to name (I-52 requirement 3.1).
 *
 * @module bug-report/current-build
 */
import "server-only";
import { UNKNOWN_BUILD } from "./bug-report";

/** As Git shortens a commit by default. */
const SHORT_COMMIT_LENGTH = 7;

/**
 * The deployed commit, shortened, or {@link UNKNOWN_BUILD} outside Vercel,
 * which sets the variable at build and at run time when the project exposes
 * its system variables
 * (https://vercel.com/docs/environment-variables/system-environment-variables,
 * read 2026-12-26).
 */
export function currentBuild(): string {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  return commit ? commit.slice(0, SHORT_COMMIT_LENGTH) : UNKNOWN_BUILD;
}
