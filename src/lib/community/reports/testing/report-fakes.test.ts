import { describe, it } from "vitest";
import { inMemoryReportStore } from "./report-fakes";
import { REPORT_STORE_CONTRACT_CASES } from "./report-store-contract";

describe("in-memory report store, contract", () => {
  it.each([...REPORT_STORE_CONTRACT_CASES])("$name", async ({ run }) => {
    let lastId = 0;
    const nextId = (kind: string) => {
      lastId += 1;
      return `${kind}-${lastId}`;
    };
    await run({
      store: inMemoryReportStore(),
      seedPlayer: async () => nextId("player"),
      newTarget: () => ({ type: "deck", id: nextId("deck") }),
    });
  });
});
