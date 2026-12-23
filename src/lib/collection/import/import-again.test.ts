/**
 * The journey of one file through the import, on the in-memory catalog and store: file, columns,
 * lookup, preview, commit. It pins what I-26 promises whole: a real export lands at printing
 * level, the same file imported again changes nothing, and this app's own export is one of them.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatCollectionPrintingCsv } from "@/lib/collection/printing-csv";
import { importChangesSchema } from "@/lib/validation/collection-import";
import { aCollectionCard } from "@/test/builders/collection";
import { applyImport } from "./apply-import";
import { importRequestBody, type NewOwnedCard } from "./import-changes";
import { readImportFile } from "./import-file";
import { planImport, type ImportMode, type ImportPlan } from "./import-plan";
import { prepareImport } from "./prepare-import";
import { aPrinting, inMemoryPrintingCatalog } from "./testing/in-memory-printing-catalog";
import { inMemoryImportStore } from "./testing/in-memory-import-store";

const PLAYER = "player-1";

/** Every printing the ManaBox export names, as a catalog. */
function catalogOf(csv: string) {
  const read = readImportFile(csv);
  if (!read.ok) throw new Error(read.reason);
  const { records, mapping } = read.file;
  const cell = (fields: readonly string[], column: number | null) => (column === null ? "" : (fields[column] ?? ""));
  return inMemoryPrintingCatalog(
    records.map(({ fields }) =>
      aPrinting({ scryfallId: cell(fields, mapping.scryfallId), setCode: cell(fields, mapping.setCode).toLowerCase(), collectorNumber: cell(fields, mapping.collectorNumber), name: cell(fields, mapping.name) })
    )
  );
}

function collectionCards(rows: readonly NewOwnedCard[]) {
  return rows.map((row, index) => aCollectionCard({ ...row, id: `row-${index}` }));
}

/** Imports `csv` once. @returns the plan the preview would show */
async function importOnce({ csv, catalog, harness, mode = "replace" }: {
  csv: string;
  catalog: ReturnType<typeof inMemoryPrintingCatalog>;
  harness: ReturnType<typeof inMemoryImportStore>;
  mode?: ImportMode;
}): Promise<ImportPlan> {
  const read = readImportFile(csv);
  if (!read.ok) throw new Error(read.reason);
  const owned = collectionCards(harness.rowsOf(PLAYER));
  const prepared = await prepareImport({ file: read.file, mapping: read.file.mapping, owned, catalog });
  const plan = planImport({ owned, cards: prepared.cards, mode });
  const changes = importChangesSchema.safeParse(JSON.parse(JSON.stringify(importRequestBody(plan))));
  if (changes.success) await applyImport({ store: harness.store, userId: PLAYER, changes: changes.data });
  return plan;
}

const MANABOX = readFileSync(path.join(import.meta.dirname, "fixtures", "manabox-real-export.csv"), "utf8");

describe("importing a collection file", () => {
  it("stores a real ManaBox export, one row per printing and finish, with every copy", async () => {
    const harness = inMemoryImportStore();

    const plan = await importOnce({ csv: MANABOX, catalog: catalogOf(MANABOX), harness });

    const rows = harness.rowsOf(PLAYER);
    expect(rows).toHaveLength(plan.created.length);
    // The file has 42 rows of one copy each: 15 of them are Lightning Bolt M11 149, one foil.
    expect(rows.reduce((copies, row) => copies + row.quantity, 0)).toBe(42);
    const bolts = rows.filter((row) => row.scryfallId === "e768c957-3a1f-42f5-853a-96942f645df5");
    expect(bolts.map(({ foil, quantity, condition }) => ({ foil, quantity, condition }))).toEqual([
      { foil: true, quantity: 1, condition: "NM" },
      { foil: false, quantity: 14, condition: null },
    ]);
  });

  it("changes nothing the second time, and asks the catalog nothing", async () => {
    const harness = inMemoryImportStore();
    const catalog = catalogOf(MANABOX);
    const first = await importOnce({ csv: MANABOX, catalog, harness });
    const after = harness.rowsOf(PLAYER);
    const questions = catalog.asked.length;

    const second = await importOnce({ csv: MANABOX, catalog, harness });

    expect(second).toMatchObject({ created: [], changed: [], unchanged: first.created.length });
    expect(harness.rowsOf(PLAYER)).toEqual(after);
    expect(catalog.asked).toHaveLength(questions);
  });

  it("adds the copies again only when the player chose to add them", async () => {
    const harness = inMemoryImportStore();
    const catalog = catalogOf(MANABOX);
    await importOnce({ csv: MANABOX, catalog, harness });

    await importOnce({ csv: MANABOX, catalog, harness, mode: "add" });

    expect(harness.rowsOf(PLAYER).reduce((copies, row) => copies + row.quantity, 0)).toBe(84);
  });

  it("brings this app's own export back unchanged", async () => {
    const harness = inMemoryImportStore();
    const card = { scryfallId: "00000000-0000-4000-8000-000000000001", name: "+2 Mace", quantity: 3, foil: true, condition: "LP", price: 0.25, imageUri: "" } as const;
    await harness.seedCard(PLAYER, card);

    const plan = await importOnce({ csv: formatCollectionPrintingCsv(harness.rowsOf(PLAYER)), catalog: inMemoryPrintingCatalog([]), harness });

    expect(plan).toMatchObject({ created: [], changed: [], unchanged: 1, conditionsKept: 0 });
  });
});
