import { describe, it } from "vitest";
import { IMPORT_STORE_CONTRACT_CASES } from "./import-store-contract";
import { inMemoryImportStore } from "./in-memory-import-store";

describe("in-memory import store, contract", () => {
  it.each(IMPORT_STORE_CONTRACT_CASES.map(({ name, run }) => ({ name, run })))("$name", async ({ run }) => {
    await run(inMemoryImportStore());
  });
});
