// @vitest-environment node
/**
 * I-50 slice 1: set codes come from one sets list, Scryfall's `/sets`, read
 * once and reused for 24 hours, never from one request per card or per set.
 * While Scryfall refuses requests for its rate limit, the read ends `blocked`
 * with the time left.
 *
 * Sociable at the adapter boundary: a recording stand-in answers the sets
 * list, and the clock is a variable.
 *
 * @module scryfall/platform-set-reader.test
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { SET_CODE_TTL_MS } from "./card-platform";
import { setsFromScryfall } from "./platform-set-reader";
import { ScryfallBlockedError } from "./request-queue";
import {
  foundSets,
  PLATFORM_SET_READER_CONTRACT,
} from "./testing/platform-reader-contract";

const DOMINARIA = { code: "dom", arena_code: "dar", mtgo_code: "dar" };
const MAGIC_2010 = { code: "m10", mtgo_code: "m10" };
const ELDRAINE = { code: "eld", arena_code: "eld", mtgo_code: "eld" };

/** Scryfall's sets list, and how many times it was asked for. */
interface SetListStandIn {
  readonly requests: string[];
  readonly loadSets: () => Promise<readonly unknown[]>;
}

/**
 * @param answers - one answer per request, in order, the last one repeated;
 *   an `Error` rejects the request with it
 */
function setListStandIn(
  ...answers: readonly (readonly unknown[] | Error)[]
): SetListStandIn {
  const requests: string[] = [];
  return {
    requests,
    loadSets: async () => {
      const answer = answers[Math.min(requests.length, answers.length - 1)];
      requests.push("/sets");
      if (answer instanceof Error) throw answer;
      return answer ?? [];
    },
  };
}

/** A reader on a clock stopped at 0 ms. */
function readerOver(standIn: SetListStandIn) {
  return setsFromScryfall({ loadSets: standIn.loadSets, now: () => 0 });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("setsFromScryfall", () => {
  it("reads Scryfall's sets list once for the sets of many cards", async () => {
    const standIn = setListStandIn([DOMINARIA, MAGIC_2010, ELDRAINE]);
    const reader = readerOver(standIn);

    const first = foundSets(await reader.read(["dom", "m10"]));
    const second = foundSets(await reader.read(["eld"]));

    expect(standIn.requests).toHaveLength(1);
    expect(first.get("dom")?.arena_code).toBe("dar");
    expect(first.get("m10")?.arena_code).toBeNull();
    expect(second.get("eld")?.mtgo_code).toBe("eld");
  });

  it("reads the list again once 24 hours have passed", async () => {
    let now = 0;
    const standIn = setListStandIn([DOMINARIA]);
    const reader = setsFromScryfall({
      loadSets: standIn.loadSets,
      now: () => now,
    });

    await reader.read(["dom"]);
    now = SET_CODE_TTL_MS - 1;
    await reader.read(["dom"]);
    expect(standIn.requests).toHaveLength(1);

    now = SET_CODE_TTL_MS;
    await reader.read(["dom"]);
    expect(standIn.requests).toHaveLength(2);
  });

  it("knows no set after a failed read, and asks again on the next one", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const standIn = setListStandIn(new Error("Scryfall did not answer"), [
      DOMINARIA,
    ]);
    const reader = readerOver(standIn);

    const failed = foundSets(await reader.read(["dom"]));
    const retried = foundSets(await reader.read(["dom"]));

    expect(warn).toHaveBeenCalledWith(
      "Scryfall sets list failed",
      "Platform set reader",
      expect.any(Error)
    );
    expect(failed.size).toBe(0);
    expect(retried.get("dom")?.arena_code).toBe("dar");
    expect(standIn.requests).toHaveLength(2);
  });

  it("answers blocked while the Scryfall queue refuses the list, and asks again later", async () => {
    const standIn = setListStandIn(new ScryfallBlockedError(9_000), [
      DOMINARIA,
    ]);
    const reader = readerOver(standIn);

    const blocked = await reader.read(["dom"]);
    const retried = foundSets(await reader.read(["dom"]));

    expect(blocked).toEqual({ kind: "blocked", retryAfterMs: 9_000 });
    expect(retried.get("dom")?.arena_code).toBe("dar");
  });

  it("asks for no list when no card names a set", async () => {
    const standIn = setListStandIn([DOMINARIA]);

    const read = foundSets(await readerOver(standIn).read([]));

    expect(read.size).toBe(0);
    expect(standIn.requests).toHaveLength(0);
  });
});

describe("setsFromScryfall honours the PlatformSetReader contract", () => {
  it.each(PLATFORM_SET_READER_CONTRACT)("$name", async ({ run }) => {
    await expect(
      run({
        holding: (held) => readerOver(setListStandIn(held)),
        blockedFor: (ms) =>
          readerOver(setListStandIn(new ScryfallBlockedError(ms))),
      })
    ).resolves.toBeUndefined();
  });
});
