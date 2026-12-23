/** The line the deck store's undos wait in. */
import { describe, expect, it } from "vitest";
import { oneAtATime } from "./one-at-a-time";

/** A task that notes its start and its end, and ends when told to. */
function heldTask(log: string[], name: string) {
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  const task = async () => {
    log.push(`${name} starts`);
    await promise;
    log.push(`${name} ends`);
  };
  return { task, end: resolve, fail: reject };
}

describe("tasks run one at a time", () => {
  it("starts a task at once when none runs", async () => {
    const log: string[] = [];
    const first = heldTask(log, "first");

    const turn = oneAtATime()(first.task);

    expect(log).toEqual(["first starts"]);
    first.end();
    await turn;
  });

  it("holds each task until the ones before it have settled", async () => {
    const log: string[] = [];
    const run = oneAtATime();
    const [first, second, third] = ["first", "second", "third"].map((name) =>
      heldTask(log, name)
    );
    third.end();
    second.end();

    const turns = [first, second, third].map(({ task }) => run(task));
    await Promise.resolve();
    expect(log).toEqual(["first starts"]);
    first.end();
    await Promise.all(turns);

    expect(log).toEqual([
      "first starts",
      "first ends",
      "second starts",
      "second ends",
      "third starts",
      "third ends",
    ]);
  });

  it("starts at once again after the line has emptied", async () => {
    const log: string[] = [];
    const run = oneAtATime();
    await run(async () => undefined);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const next = heldTask(log, "next");

    const turn = run(next.task);

    expect(log).toEqual(["next starts"]);
    next.end();
    await turn;
  });

  it("tells a failure to its own caller, and still runs the next task", async () => {
    const log: string[] = [];
    const run = oneAtATime();
    const first = heldTask(log, "first");
    const second = heldTask(log, "second");
    second.end();

    const failed = run(first.task);
    const next = run(second.task);
    first.fail(new Error("offline"));

    await expect(failed).rejects.toThrow("offline");
    await next;
    expect(log).toEqual(["first starts", "second starts", "second ends"]);
  });
});
