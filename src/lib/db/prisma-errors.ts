/**
 * Recognising the Prisma errors that a caller handles instead of failing on.
 *
 * Shared kernel, next to the Prisma client (`lib/db/prisma.ts`). It answers four
 * questions. Is a table or a column missing (the session registry, the deck builds)? Did a
 * transaction lose to another writer (the collection import)?
 * Did a write name a row deleted meanwhile (the fork of a build)?
 * And did a write lose a race to a concurrent insert? For that one, the
 * idempotent create (`lib/db/create-once.ts`), the collection add route and
 * the Playwright user provisioning (`lib/auth/helpers.ts`) each read the
 * winner's row when it did.
 *
 * Error codes: https://www.prisma.io/docs/v6/orm/reference/error-reference
 * (Prisma 6, read 2026-11-11).
 *
 * @module db/prisma-errors
 */

/** P2002, "Unique constraint failed on the {constraint}". */
const UNIQUE_VIOLATION = "P2002";

/**
 * Whether a rejected Prisma write failed on a unique index, which in this app
 * means another request inserted the same key first.
 *
 * The check reads the `code` property and never uses
 * `instanceof Prisma.PrismaClientKnownRequestError`: the in-memory fakes in
 * `src/test/` and the route tests reject with a plain object or `Error` that
 * carries the code, and the check keeps this module free of the Prisma runtime.
 *
 * @param error - the reason a Prisma promise rejected with; any value
 * @returns false for anything that is not an object with code P2002
 */
export function isUniqueViolation(error: unknown): boolean {
  return hasCode(error, UNIQUE_VIOLATION);
}

/** P2003, "Foreign key constraint failed on the field". */
const FOREIGN_KEY_VIOLATION = "P2003";

/**
 * Whether a write named a row that is gone: another request deleted it first.
 *
 * @param error - the reason a Prisma promise rejected with; any value
 */
export function isForeignKeyViolation(error: unknown): boolean {
  return hasCode(error, FOREIGN_KEY_VIOLATION);
}

/** P2034, "Transaction failed due to a write conflict or a deadlock". */
const WRITE_CONFLICT = "P2034";

/**
 * Whether a transaction failed because another one wrote a row it had read or
 * was writing. Nothing it wrote is stored.
 *
 * @param error - the reason a Prisma promise rejected with; any value
 */
export function isWriteConflict(error: unknown): boolean {
  return hasCode(error, WRITE_CONFLICT);
}

/** P2022, "The column does not exist in the current database". */
const MISSING_COLUMN = "P2022";

/**
 * Whether a call failed because a column it names does not exist: the code runs before the migration
 * that adds it.
 *
 * @param error - the reason a Prisma promise rejected with; any value
 */
export function isMissingColumn(error: unknown): boolean {
  return hasCode(error, MISSING_COLUMN);
}

/** P2021, "The table does not exist in the current database". */
const MISSING_TABLE = "P2021";
/** P2010, "Raw query failed"; `meta.code` then holds PostgreSQL's own code. */
const RAW_QUERY_FAILED = "P2010";
/** https://www.postgresql.org/docs/16/errcodes-appendix.html, read 2026-12-27. */
const UNDEFINED_TABLE = "42P01";

/**
 * Whether a call failed because its table does not exist: the code runs before
 * the migration that creates it.
 *
 * @param error - the reason a Prisma promise rejected with; any value
 */
export function isMissingTable(error: unknown): boolean {
  if (hasCode(error, MISSING_TABLE)) return true;
  return (
    hasCode(error, RAW_QUERY_FAILED) &&
    typeof error === "object" &&
    error !== null &&
    "meta" in error &&
    hasCode(error.meta, UNDEFINED_TABLE)
  );
}

/**
 * The rows, or none while the site runs before the migration that brings what they need.
 *
 * @param isMissing - `isMissingTable` or `isMissingColumn`
 * @throws what the read rejected with, for any other reason
 */
export async function noneWhileMissing<Row>(
  isMissing: (error: unknown) => boolean,
  rows: Promise<Row[]>
): Promise<Row[]> {
  try {
    return await rows;
  } catch (error) {
    if (isMissing(error)) return [];
    throw error;
  }
}

function hasCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
