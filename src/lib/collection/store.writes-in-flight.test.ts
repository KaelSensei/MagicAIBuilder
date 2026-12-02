/**
 * I-16 slice 6: the collection store reports its writes saved once the last
 * one settles, and a store reset forgets the writes it held, so a write that
 * never settled in one test does not keep `isSyncing` up in the next.
 *
 * Sociable at the HTTP boundary: the real store, MSW serving the collection
 * row route (ADR 0005, rule 4). A request no handler serves fails the test.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { useCollectionStore } from "./store";

function isSyncing(): boolean {
  return useCollectionStore.getState().isSyncing;
}

describe("the collection store's writes in flight", () => {
  const server = setupMsw(
    http.delete("/api/collection/:id", () => HttpResponse.json({}))
  );

  beforeEach(() => {
    useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  });

  it("reports the collection saved once the last of two overlapping writes settles", async () => {
    const firstRemoval = Promise.withResolvers<void>();
    server.use(
      http.delete(
        "/api/collection/owned-1",
        async () => {
          await firstRemoval.promise;
          return HttpResponse.json({});
        },
        { once: true }
      )
    );

    const removingFirst = useCollectionStore
      .getState()
      .removeFromCollection("owned-1");
    await useCollectionStore.getState().removeFromCollection("owned-2");
    expect(isSyncing()).toBe(true);

    firstRemoval.resolve();
    await removingFirst;
    expect(isSyncing()).toBe(false);
  });

  it("forgets a write still in flight when the store is reset", async () => {
    const unanswered = Promise.withResolvers<void>();
    server.use(
      http.delete(
        "/api/collection/owned-1",
        async () => {
          await unanswered.promise;
          return HttpResponse.json({});
        },
        { once: true }
      )
    );
    const removingBeforeReset = useCollectionStore
      .getState()
      .removeFromCollection("owned-1");
    expect(isSyncing()).toBe(true);

    useCollectionStore.setState(useCollectionStore.getInitialState(), true);
    await useCollectionStore.getState().removeFromCollection("owned-2");

    expect(isSyncing()).toBe(false);
    unanswered.resolve();
    await removingBeforeReset;
  });
});
