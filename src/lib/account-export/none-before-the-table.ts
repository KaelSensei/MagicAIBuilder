/**
 * Lets the account export read a table that a migration has yet to create.
 *
 * Identity context.
 *
 * @module account-export/none-before-the-table
 */
import { isMissingTable, noneWhileMissing } from "@/lib/db/prisma-errors";

/** The rows, or none while the site runs before the migration that creates their table. */
export const noneBeforeTheTable = <Row>(rows: Promise<Row[]>): Promise<Row[]> =>
  noneWhileMissing(isMissingTable, rows);
