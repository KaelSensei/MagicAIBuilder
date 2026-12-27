import { describe, it } from "vitest";
import { inMemoryDecisionStore } from "./decision-fakes";
import { DECISION_STORE_CONTRACT_CASES } from "./decision-store-contract";

describe("in-memory decision store, contract", () => {
  it.each([...DECISION_STORE_CONTRACT_CASES])("$name", async ({ run }) => {
    const store = inMemoryDecisionStore();
    let lastId = 0;
    const nextId = (kind: string) => {
      lastId += 1;
      return `${kind}-${lastId}`;
    };
    await run({
      store,
      seedPlayer: async () => nextId("player"),
      seedComment: async () => ({ type: "comment", id: nextId("comment") }),
      seedReport: async (target, reporterId) => {
        const id = nextId("report");
        store.waiting.set(id, { id, target, reporterId });
        return id;
      },
      isWaiting: async (id) => store.waiting.has(id),
    });
  });
});
