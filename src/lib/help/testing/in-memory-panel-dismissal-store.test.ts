/** Runs the panel dismissal store contract against the in-memory fake. */
import { describe, it } from "vitest";
import { inMemoryPanelDismissalStore } from "./in-memory-panel-dismissal-store";
import { PANEL_DISMISSAL_STORE_CASES } from "./panel-dismissal-store-contract";

describe("in-memory panel dismissal store, contract", () => {
  it.each(PANEL_DISMISSAL_STORE_CASES)("$name", async ({ run }) => {
    const { store, deleteAccount } = inMemoryPanelDismissalStore();
    let accounts = 0;
    await run({
      store,
      seedAccount: async () => {
        accounts += 1;
        return `user-${accounts}`;
      },
      deleteAccount: async (userId) => deleteAccount(userId),
    });
  });
});
