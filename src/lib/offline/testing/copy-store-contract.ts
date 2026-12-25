/**
 * What any store of offline copies must do (ADR 0005): run against the Cache
 * Storage adapter and against the in-memory fake, so a use case tested on the
 * fake behaves the same on a device.
 *
 * @module offline/testing/copy-store-contract
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { OfflineCopyStore } from "@/lib/offline/copy-store";
import { anOfflineCopy } from "./offline-copy-builder";

/** A store, and how a test makes the device run out of room. */
export interface CopyStoreUnderTest {
  readonly store: OfflineCopyStore;
  /** Leaves room for this many more files. */
  readonly fillAfter: (files: number) => void;
}

const PICTURE = "https://cards.scryfall.io/grid/front/a/b/ab.webp?1600";
const textBlob = (text: string) => new Blob([text], { type: "image/webp" });

/**
 * Declares the contract's tests.
 *
 * @param name - the implementation, as the report shows it
 * @param setUp - a fresh, empty store
 */
export function describeCopyStoreContract(
  name: string,
  setUp: () => CopyStoreUnderTest
): void {
  describe(`offline copy store contract: ${name}`, () => {
    let store: OfflineCopyStore;
    let fillAfter: CopyStoreUnderTest["fillAfter"];

    beforeEach(() => {
      ({ store, fillAfter } = setUp());
    });

    it("reads back a finished copy and its pictures", async () => {
      const copy = anOfflineCopy({ copyId: "copy-1" });
      const draft = await store.begin("copy-1");
      await draft.addPicture(PICTURE, textBlob("ring"));
      await draft.finish(copy);

      expect(await store.read("copy-1")).toEqual(copy);
      const picture = await store.picture("copy-1", PICTURE);
      expect(await picture?.text()).toBe("ring");
      expect(picture?.type).toBe("image/webp");
    });

    it("answers the size of each file it stores", async () => {
      const draft = await store.begin("copy-1");

      expect(await draft.addPicture(PICTURE, textBlob("four"))).toBe(4);
      expect(
        await draft.addFile({ path: "/a.js", response: new Response("abc") })
      ).toBe(3);
    });

    it("has no copy before the draft is finished, nor under another id", async () => {
      const draft = await store.begin("copy-1");
      await draft.addPicture(PICTURE, textBlob("ring"));

      expect(await store.read("copy-1")).toBeNull();
      expect(await store.read("copy-2")).toBeNull();
      expect(await store.picture("copy-2", PICTURE)).toBeNull();
      expect(await store.picture("copy-1", "https://other.test/a")).toBeNull();
    });

    it("drops a draft with all it holds, and leaves the finished copy alone", async () => {
      const kept = await store.begin("copy-1");
      await kept.finish(anOfflineCopy({ copyId: "copy-1" }));
      const draft = await store.begin("copy-2");
      await draft.addPicture(PICTURE, textBlob("ring"));

      await draft.discard();

      expect(await store.picture("copy-2", PICTURE)).toBeNull();
      expect(await store.read("copy-1")).not.toBeNull();
    });

    it("keeps one copy and deletes the others", async () => {
      for (const copyId of ["copy-1", "copy-2", "copy-3"]) {
        const draft = await store.begin(copyId);
        await draft.finish(anOfflineCopy({ copyId }));
      }

      await store.keepOnly("copy-2");

      expect(await store.read("copy-1")).toBeNull();
      expect((await store.read("copy-2"))?.copyId).toBe("copy-2");
      expect(await store.read("copy-3")).toBeNull();
    });

    it("refuses with the browser's quota error when the device is full", async () => {
      const draft = await store.begin("copy-1");
      fillAfter(1);
      await draft.addPicture(PICTURE, textBlob("ring"));

      await expect(
        draft.addPicture(`${PICTURE}2`, textBlob("more"))
      ).rejects.toMatchObject({ name: "QuotaExceededError" });
      await expect(
        draft.finish(anOfflineCopy({ copyId: "copy-1" }))
      ).rejects.toMatchObject({ name: "QuotaExceededError" });
    });
  });
}
