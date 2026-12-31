/**
 * What the code reads that the database lacks.
 *
 * A deployment does not migrate the database: Vercel only builds the app, and
 * the migrations are applied by hand. A release that forgets them leaves the
 * code asking for columns that do not exist, on a database that still answers
 * (release of 2026-12-29, issue #2494).
 *
 * Shared kernel, server only. It sees tables and columns; a missing index, enum
 * value or data change does not show here.
 *
 * @module db/missing-schema
 */
import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";

/** One column as PostgreSQL lists it. */
interface DatabaseColumn {
  readonly table: string;
  readonly column: string;
}

/** The columns of a model: its fields, less the relations to other models. */
function columnsOf(model: Prisma.DMMF.Model): readonly string[] {
  return model.fields
    .filter((field) => field.kind !== "object")
    .map((field) => `${model.name}.${field.name}`);
}

/**
 * Compares the database with the Prisma schema this build was made from.
 * What the database holds beyond it is fine: a migration may be applied before
 * the release that needs it.
 *
 * No model or field of the schema is renamed with `@@map` or `@map`, so their
 * names are those of the tables and columns.
 *
 * @param client - the database to look at
 * @returns each missing table as `Table`, and each column missing from a table
 *   that exists as `Table.column`
 * @throws the driver's error when the database does not answer
 */
export async function readMissingSchema(
  client: Pick<PrismaClient, "$queryRaw">
): Promise<readonly string[]> {
  const columns = await client.$queryRaw<DatabaseColumn[]>`
    SELECT table_name::text AS "table", column_name::text AS "column"
    FROM information_schema.columns
    WHERE table_schema = current_schema()`;
  const present = new Set(
    columns.flatMap(({ table, column }) => [table, `${table}.${column}`])
  );
  return Prisma.dmmf.datamodel.models.flatMap((model) =>
    present.has(model.name)
      ? columnsOf(model).filter((column) => !present.has(column))
      : [model.name]
  );
}
