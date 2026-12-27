// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { cache, startRequest } from "./request-cache-stand-in";

beforeEach(() => startRequest());

it("reads once for the same arguments within a request", async () => {
  const read = vi.fn(async (id: string) => `deck ${id}`);
  const cached = cache(read);

  expect(await Promise.all([cached("a"), cached("a"), cached("b")])).toEqual([
    "deck a",
    "deck a",
    "deck b",
  ]);
  expect(read).toHaveBeenCalledTimes(2);
});

it("reads again in the next request", () => {
  const read = vi.fn(() => "deck");
  const cached = cache(read);

  cached();
  startRequest();
  cached();

  expect(read).toHaveBeenCalledTimes(2);
});
