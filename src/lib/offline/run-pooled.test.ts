/** Running a few downloads at a time (I-19 slice 2). */
import { describe, expect, it } from "vitest";
import { runPooled } from "./run-pooled";

const later = () => new Promise((resolve) => setTimeout(resolve, 1));

describe("runPooled", () => {
  it("runs every item once, in order, and never more than its size at once", async () => {
    const started: number[] = [];
    let running = 0;
    let most = 0;

    await runPooled([1, 2, 3, 4, 5], 2, async (item) => {
      started.push(item);
      running += 1;
      most = Math.max(most, running);
      await later();
      running -= 1;
    });

    expect(started).toEqual([1, 2, 3, 4, 5]);
    expect(most).toBe(2);
  });

  it("settles what runs before it rejects, and starts nothing more", async () => {
    const finished: number[] = [];

    await expect(
      runPooled([1, 2, 3, 4], 2, async (item) => {
        if (item === 1) throw new Error("full");
        await later();
        finished.push(item);
      })
    ).rejects.toThrow("full");

    expect(finished).toEqual([2]);
    await later();
    expect(finished).toEqual([2]);
  });

  it("ends at once with nothing to do", async () => {
    await expect(
      runPooled([], 6, () => Promise.reject(new Error("called")))
    ).resolves.toBeUndefined();
  });
});
